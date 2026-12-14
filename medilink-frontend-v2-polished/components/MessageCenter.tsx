'use client';

import { Fragment, FormEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUp, ChevronDown } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { api, getApiCacheValue, getApiEventUrl, getApiUrl, subscribeApiCache } from '@/lib/api';
import type { Conversation, Message, Profile } from '@/lib/types';
import { useAutoRefresh } from '@/lib/use-auto-refresh';
import { formatCompensation, formatDate, formatDateTime } from '@/lib/format';
import { candidateContractedArticle, candidateHas, candidateNoun, candidateWithArticle } from '@/lib/grammar';
import { Alert, Badge, Button, Card, EmptyState, Field, Input, LoadingCard, Textarea } from './ui';
import { useAuth } from './AuthProvider';
import { ProfileAvatar } from './ProfileAvatar';
import { errorMessage } from '@/lib/user-facing';


const chatDay = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });
const chatTime = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' });
const WORKFLOW_PREFIX = '__MEDILINK_WORKFLOW__';

type ConversationWithLast = Conversation & { messages?: Message[] };
type ChatMessage = Message & { localStatus?: 'pending' };
type RealtimeEvent = {
  type: 'message.created';
  conversationId: string;
  message: Message;
};
type WorkflowKind =
  | 'FINAL_PROPOSAL'
  | 'PAYMENT_REQUIRED'
  | 'PROPOSAL_REJECTED'
  | 'FUNDS_SECURED'
  | 'MISSION_COMPLETED'
  | 'PAYMENT_RELEASED'
  | 'INVOICES_GENERATED';

type ProposalPayload = {
  compensationMode?: string;
  amount?: number;
  currency?: string;
  retrocessionPercentage?: number | null;
  startDate?: string;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  notes?: string;
};

type InvoicePayload = {
  id: string;
  type: 'RECRUITER_INVOICE' | 'CANDIDATE_RECEIPT';
  number: string;
  amount: number;
  currency: string;
  issuedAt: string;
};

type WorkflowPayload = {
  kind: WorkflowKind;
  proposal?: ProposalPayload;
  invoices?: InvoicePayload[];
};

type MobileWorkflowOption = {
  label: string;
  description: string;
  busyLabel?: string;
  tone?: 'primary' | 'light' | 'danger' | 'success';
  disabled?: boolean;
  busy?: boolean;
  onSelect: () => void;
};

type MobileTimelineStep = {
  key: string;
  title: string;
  description: string;
  status: 'done' | 'current' | 'waiting' | 'locked' | 'rejected';
  options?: MobileWorkflowOption[];
};

type ProposalForm = {
  compensationMode: string;
  amount: string;
  currency: string;
  retrocessionPercentage: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  notes: string;
};

type ReleasePaymentPayload = {
  grossHonorariaCents?: number;
  candidateAmountCents: number;
  dueDate?: string;
  paidAt?: string;
  notes?: string;
};

function parseWorkflow(message: Message): WorkflowPayload | null {
  if (message.messageType !== 'SYSTEM' || !message.body.startsWith(WORKFLOW_PREFIX)) return null;
  try {
    return JSON.parse(message.body.slice(WORKFLOW_PREFIX.length)) as WorkflowPayload;
  } catch {
    return null;
  }
}

function isRecruiterRole(role?: string) {
  return role === 'ESTABLISHMENT_OWNER'
    || role === 'ESTABLISHMENT_ADMIN'
    || role === 'ESTABLISHMENT_RECRUITER';
}

function createClientRequestId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map<string, ChatMessage>();
  const byClientRequest = new Map<string, ChatMessage>();

  [...current, ...incoming].forEach((message) => {
    const clientKey = message.clientRequestId
      ? `${message.conversationId}:${message.senderUserId}:${message.clientRequestId}`
      : null;
    const existing = clientKey ? byClientRequest.get(clientKey) : null;

    if (existing) {
      const preferred = existing.localStatus === 'pending' && message.localStatus !== 'pending' ? message : existing;
      byId.delete(existing.id);
      byId.set(preferred.id, preferred);
      byClientRequest.set(clientKey!, preferred);
      return;
    }

    byId.set(message.id, message);
    if (clientKey) byClientRequest.set(clientKey, message);
  });

  return Array.from(byId.values()).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

function workflowLabel(kind: WorkflowKind) {
  const labels: Record<WorkflowKind, string> = {
    FINAL_PROPOSAL: 'Proposition finale',
    PAYMENT_REQUIRED: 'Confirmation requise',
    PROPOSAL_REJECTED: 'Proposition refusée',
    FUNDS_SECURED: 'Mission confirmée',
    MISSION_COMPLETED: 'Mission terminée',
    PAYMENT_RELEASED: 'Rétrocession validée',
    INVOICES_GENERATED: 'Factures générées',
  };
  return labels[kind];
}

function profileName(profile?: Profile | null) {
  return [profile?.firstName, profile?.lastName].filter(Boolean).join(' ');
}

export function MessageCenter({ establishmentId }: { establishmentId?: string }) {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const conversationIdParam = searchParams.get('id');
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 620px)').matches : false
  ));
  const [conversations, setConversations] = useState<ConversationWithLast[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [conversationQuery, setConversationQuery] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [body, setBody] = useState('');
  const [proposalOpen, setProposalOpen] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const [desktopTimelineOpen, setDesktopTimelineOpen] = useState(false);
  const [proposal, setProposal] = useState<ProposalForm>({
    compensationMode: 'RETROCESSION',
    amount: '',
    currency: 'EUR',
    retrocessionPercentage: '',
    startDate: '',
    endDate: '',
    startTime: '',
    endTime: '',
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [sendingMessage, setSendingMessage] = useState(false);
  const messageLayoutRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const sendingMessageRef = useRef(0);
  const composerId = useId();
  const composerHelpId = `${composerId}-help`;
  const conversationTitleId = useId();
  activeIdRef.current = activeId;

  function scopeConversations(data: ConversationWithLast[]) {
    return establishmentId
      ? data.filter((conversation) => conversation.establishmentId === establishmentId)
      : data;
  }

  const active = useMemo(() => conversations.find((c) => c.id === activeId) || null, [conversations, activeId]);
  const visibleConversations = useMemo(() => {
    const query = conversationQuery.trim().toLowerCase();
    if (!query) return conversations;

    return conversations.filter((conversation) => {
      const last = conversation.messages?.[0];
      return [
        conversation.establishment?.name,
        conversation.mission?.title,
        conversation.mission?.city,
        last?.body.startsWith(WORKFLOW_PREFIX) ? 'Mise à jour du suivi' : last?.body,
      ].some((value) => value?.toLowerCase().includes(query));
    });
  }, [conversationQuery, conversations]);
  const workflows = useMemo(() => messages.map((m) => ({ message: m, workflow: parseWorkflow(m) })).filter((x) => x.workflow), [messages]);
  const lastProposal = useMemo(
    () => [...workflows].reverse().find((x) => x.workflow?.kind === 'FINAL_PROPOSAL') || null,
    [workflows],
  );
  const state = useMemo(() => {
    const kinds = workflows.map((x) => x.workflow?.kind);
    return {
      hasProposal: kinds.includes('FINAL_PROPOSAL'),
      paymentRequired: kinds.includes('PAYMENT_REQUIRED'),
      fundsSecured: kinds.includes('FUNDS_SECURED'),
      rejected: kinds.includes('PROPOSAL_REJECTED'),
      completed: kinds.includes('MISSION_COMPLETED'),
      released: kinds.includes('PAYMENT_RELEASED'),
      invoices: kinds.includes('INVOICES_GENERATED'),
    };
  }, [workflows]);

  const recruiter = isRecruiterRole(user?.role);
  const candidate = user?.role === 'CANDIDATE';
  const currentRetrocession = lastProposal?.workflow?.proposal?.compensationMode === 'RETROCESSION';
  const activeCandidateProfile = active?.application?.candidate?.profile;
  const activeEstablishmentPhoto = active?.establishment?.photos?.find((photo) => photo.isPrimary && photo.url)?.url
    || active?.establishment?.photos?.find((photo) => photo.url)?.url
    || active?.establishment?.logoUrl;
  const activeConversationPhoto = recruiter ? activeCandidateProfile?.avatarUrl : activeEstablishmentPhoto;
  const activeConversationName = recruiter
    ? profileName(activeCandidateProfile) || 'Remplaçant'
    : active?.establishment?.name || 'Établissement';
  const currentStatus = state.invoices
    ? 'Factures disponibles'
    : state.released
      ? currentRetrocession ? 'Rétrocession validée' : 'Paiement libéré'
      : state.completed
        ? 'Mission terminée'
        : state.fundsSecured
          ? 'Mission confirmée'
          : state.paymentRequired
            ? 'Confirmation requise'
          : state.rejected
            ? 'Proposition refusée'
            : state.hasProposal
              ? 'Proposition envoyée'
              : 'Discussion';

  async function loadConversations(options: { reload?: boolean } = {}) {
    try {
      const data = options.reload
        ? await api.reload<ConversationWithLast[]>('/conversations')
        : await api.get<ConversationWithLast[]>('/conversations');
      const scopedData = scopeConversations(data);
      setConversations(scopedData);
      const requestedId = conversationIdParam && scopedData.some((item) => item.id === conversationIdParam)
        ? conversationIdParam
        : null;
      const initialActiveId = requestedId || (scopedData[0] && !isMobile ? scopedData[0].id : null);
      if (initialActiveId) {
        setActiveId(initialActiveId);
      }
      scopedData.slice(0, 3).forEach((conversation) => {
        if (conversation.id !== activeIdRef.current) {
          api.preload(`/conversations/${conversation.id}/messages`);
        }
      });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  async function loadMessages(id: string, options: { reload?: boolean } = {}) {
    try {
      const path = `/conversations/${id}/messages`;
      const data = options.reload
        ? await api.reload<Message[]>(path)
        : await api.get<Message[]>(path);
      if (activeIdRef.current === id) {
        setMessages((prev) => mergeMessages(prev, data));
      }
      await api.postSilent(`/conversations/${id}/read`, {});
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  useEffect(() => {
    const media = window.matchMedia('(max-width: 620px)');
    const update = () => setIsMobile(media.matches);

    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!isMobile && !activeId && conversations[0]) {
      const initialActiveId = conversationIdParam || conversations[0].id;
      setActiveId(initialActiveId);
    }
  }, [isMobile, activeId, conversations, conversationIdParam]);
  useEffect(() => {
    const unsubscribe = subscribeApiCache<ConversationWithLast[]>('/conversations', (data) => {
      const scopedData = scopeConversations(data);
      setConversations(scopedData);
      const requestedId = conversationIdParam && scopedData.some((item) => item.id === conversationIdParam)
        ? conversationIdParam
        : null;
      const initialActiveId = requestedId || (scopedData[0] && !isMobile ? scopedData[0].id : null);
      if (!activeIdRef.current && initialActiveId) setActiveId(initialActiveId);
      scopedData.slice(0, 3).forEach((conversation) => {
        if (conversation.id !== activeIdRef.current) {
          api.preload(`/conversations/${conversation.id}/messages`);
        }
      });
    });

    void loadConversations();
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- souscription posée une seule fois au montage
  }, []);
  useEffect(() => {
    if (conversationIdParam && conversations.some((item) => item.id === conversationIdParam)) {
      setActiveId(conversationIdParam);
    } else if (conversationIdParam && !loading) {
      setActiveId(null);
    }
  }, [conversationIdParam, conversations, loading]);
  useEffect(() => {
    if (!activeId) return;
    setMobileOptionsOpen(false);
    const path = `/conversations/${activeId}/messages`;
    const cachedMessages = getApiCacheValue<Message[]>(path);
    if (cachedMessages) {
      void cachedMessages.then((data) => {
        if (activeIdRef.current === activeId) setMessages(data);
      });
    } else {
      setMessages([]);
    }
    void loadMessages(activeId);
    const current = conversations.find((c) => c.id === activeId);
    setProposal({
      compensationMode: current?.mission?.compensationMode || 'RETROCESSION',
      amount: current?.mission?.compensationAmount ? String(current.mission.compensationAmount) : '',
      currency: current?.mission?.compensationCurrency || 'EUR',
      retrocessionPercentage: current?.mission?.retrocessionPercentage ? String(current.mission.retrocessionPercentage) : '',
      startDate: current?.mission?.startDate ? current.mission.startDate.slice(0, 10) : '',
      endDate: current?.mission?.endDate ? current.mission.endDate.slice(0, 10) : '',
      startTime: current?.mission?.startTime || '',
      endTime: current?.mission?.endTime || '',
      notes: '',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- conversations lu pour initialiser le formulaire, ne doit pas déclencher un reset à chaque refresh
  }, [activeId]);

  useAutoRefresh(() => refresh({ reload: true }), { enabled: !loading });
  useEffect(() => {
    if (!activeId) return;
    return subscribeApiCache<Message[]>(`/conversations/${activeId}/messages`, (data) => {
      if (activeIdRef.current === activeId) {
        setMessages((prev) => mergeMessages(prev, data));
      }
    });
  }, [activeId]);
  useEffect(() => {
    if (!isMobile) setMobileOptionsOpen(false);
  }, [isMobile]);
  useEffect(() => {
    const layout = messageLayoutRef.current;
    if (!layout || isMobile || loading) {
      layout?.style.removeProperty('--message-layout-height');
      return;
    }

    let frame = 0;
    const updateLayoutHeight = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const rect = layout.getBoundingClientRect();
        const mobileNav = document.querySelector<HTMLElement>('.mobile-bottom-nav');
        const navRect = mobileNav?.getBoundingClientRect();
        const bottom = navRect && navRect.height > 0 ? Math.min(window.innerHeight, navRect.top) : window.innerHeight;
        const availableHeight = Math.floor(bottom - rect.top - 16);
        layout.style.setProperty('--message-layout-height', `${Math.max(240, availableHeight)}px`);
      });
    };

    updateLayoutHeight();
    window.addEventListener('resize', updateLayoutHeight);
    window.addEventListener('orientationchange', updateLayoutHeight);

    const resizeObserver = new ResizeObserver(updateLayoutHeight);
    if (layout.parentElement) resizeObserver.observe(layout.parentElement);
    if (layout.previousElementSibling) resizeObserver.observe(layout.previousElementSibling);
    void document.fonts?.ready.then(updateLayoutHeight);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', updateLayoutHeight);
      window.removeEventListener('orientationchange', updateLayoutHeight);
      resizeObserver.disconnect();
      layout.style.removeProperty('--message-layout-height');
    };
  }, [isMobile, loading, conversations.length]);
  useEffect(() => {
    if (!activeId) return;
    messagesEndRef.current?.scrollIntoView({ block: 'end' });
  }, [activeId, messages.length]);
  useEffect(() => {
    function refreshWhenVisible() {
      if (document.visibilityState !== 'visible') return;
      void refresh();
    }

    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('focus', refreshWhenVisible);

    return () => {
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('focus', refreshWhenVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh lu via la fermeture, ré-abonner à chaque identité casserait le focus refresh
  }, [activeId]);
  useEffect(() => {
    const source = new EventSource(getApiEventUrl('/conversations/events'), { withCredentials: true });

    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as RealtimeEvent;
        if (payload.type !== 'message.created') return;

        if (activeIdRef.current === payload.conversationId) {
          setMessages((prev) => mergeMessages(prev, [payload.message]));
          void api.postSilent(`/conversations/${payload.conversationId}/read`, {});
        }

        api.get<ConversationWithLast[]>('/conversations')
          .then((data) => setConversations(scopeConversations(data)))
          .catch((e: Error) => setError(errorMessage(e)));
      } catch {
        // Ignore malformed realtime payloads; the next focus refresh will recover state.
      }
    };

    return () => source.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connexion SSE posée une seule fois au montage, scope lu via les refs
  }, []);

  async function refresh(options: { reload?: boolean } = {}) {
    if (activeId) await loadMessages(activeId, options);
    await loadConversations(options);
  }

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const messageBody = body.trim();
    if (!activeId || !messageBody) return;

    const conversationId = activeId;
    const clientRequestId = createClientRequestId();
    const pendingMessage: ChatMessage = {
      id: `pending-${clientRequestId}`,
      conversationId,
      senderUserId: user?.id || '',
      clientRequestId,
      body: messageBody,
      messageType: 'TEXT',
      createdAt: new Date().toISOString(),
      localStatus: 'pending',
    };

    sendingMessageRef.current += 1;
    setSendingMessage(true);
    setError(null);
    setBody('');
    setMessages((prev) => mergeMessages(prev, [pendingMessage]));
    try {
      const created = await api.post<Message>(`/conversations/${conversationId}/messages`, { body: messageBody, clientRequestId });
      if (activeIdRef.current === conversationId) {
        setMessages((prev) => mergeMessages(prev, [created]));
      }
      await loadConversations();
    } catch (e) {
      setMessages((prev) => prev.filter((message) => message.clientRequestId !== clientRequestId));
      if (activeIdRef.current === conversationId) setBody(messageBody);
      setError(errorMessage(e));
    } finally {
      sendingMessageRef.current = Math.max(0, sendingMessageRef.current - 1);
      setSendingMessage(sendingMessageRef.current > 0);
    }
  }

  async function submitProposal(e: FormEvent) {
    e.preventDefault();
    if (!activeId) return;
    setBusyAction('proposal');
    setError(null);
    try {
      await api.post(`/conversations/${activeId}/proposal`, {
        compensationMode: 'RETROCESSION',
        amount: undefined,
        currency: proposal.currency || 'EUR',
        retrocessionPercentage: proposal.retrocessionPercentage ? Number(proposal.retrocessionPercentage) : undefined,
        startDate: proposal.startDate || undefined,
        endDate: proposal.endDate || undefined,
        startTime: proposal.startTime || undefined,
        endTime: proposal.endTime || undefined,
        notes: proposal.notes || undefined,
      });
      setProposalOpen(false);
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  async function runAction(action: string, path: string, payload: Record<string, unknown> = {}) {
    if (!activeId) return;
    setBusyAction(action);
    setError(null);
    try {
      await api.post(`/conversations/${activeId}${path}`, payload);
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  function focusRetrocessionForm() {
    setMobileOptionsOpen(false);
    window.setTimeout(() => {
      document.getElementById('retrocession-release-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  }

  async function withdrawApplication(appId: string, isAccepted: boolean) {
    const confirmMessage = isAccepted 
      ? 'Annuler cette mission ?' 
      : 'Retirer cette candidature ?';
      
    if (!confirm(confirmMessage)) return;
    setBusyAction('withdraw');
    setError(null);
    try {
      await api.post(`/applications/${appId}/withdraw`, {});
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  async function downloadInvoice(kind: 'recruiter' | 'candidate') {
    if (!activeId) return;
    setBusyAction(`download-${kind}`);
    setError(null);
    try {
      const response = await fetch(getApiUrl(`/conversations/${activeId}/invoices/${kind}.pdf`), {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Téléchargement de la facture impossible.');

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const disposition = response.headers.get('Content-Disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/);
      link.href = url;
      link.download = match?.[1] || (kind === 'recruiter' ? 'facture-etablissement.pdf' : 'justificatif-candidat.pdf');
      link.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) return <LoadingCard label="Chargement des conversations..." />;
  if (conversations.length === 0) {
    return <EmptyState title="Aucune conversation" description="Les conversations sont créées automatiquement quand une candidature est envoyée." />;
  }

  const showConversationList = !isMobile || !activeId;
  const showMessagePane = !isMobile || Boolean(activeId);
  const candidateCanAnswerLatest = candidate && Boolean(lastProposal) && !state.paymentRequired && !state.fundsSecured && !state.rejected;
  const proposalAction: MobileWorkflowOption = {
    label: state.rejected ? 'Nouvelle proposition' : state.hasProposal ? 'Modifier la proposition' : 'Envoyer une proposition',
    description: 'Préparer les conditions finales dans la conversation.',
    busy: busyAction === 'proposal',
    busyLabel: 'Préparation...',
    onSelect: () => setProposalOpen(true),
  };
  const acceptAction: MobileWorkflowOption = {
    label: 'Accepter',
    description: 'Valider les conditions finales.',
    tone: 'success',
    disabled: Boolean(busyAction),
    busy: busyAction === 'accept',
    busyLabel: 'Acceptation...',
    onSelect: () => runAction('accept', '/proposal/accept'),
  };
  const rejectAction: MobileWorkflowOption = {
    label: 'Refuser',
    description: 'Continuer l’échange dans le chat.',
    tone: 'danger',
    disabled: Boolean(busyAction),
    busy: busyAction === 'reject',
    busyLabel: 'Refus...',
    onSelect: () => runAction('reject', '/proposal/reject'),
  };
  const refreshAction: MobileWorkflowOption = {
    label: 'Actualiser',
    description: 'Recharger les messages et le suivi.',
    tone: 'light',
    disabled: Boolean(busyAction),
    onSelect: () => void refresh(),
  };
  const withdrawAction: MobileWorkflowOption | null = candidate && active?.application && !['CANCELLED', 'WITHDRAWN', 'REJECTED'].includes(active.application.status)
    ? {
        label: active.application.status === 'ACCEPTED' ? 'Annuler la mission' : 'Retirer candidature',
        description: active.application.status === 'ACCEPTED'
          ? 'Annuler votre participation validée pour cette mission.'
          : 'Retirer votre candidature pour cette mission.',
        tone: 'danger',
        disabled: Boolean(busyAction),
        onSelect: () => void withdrawApplication(active.application!.id, active.application!.status === 'ACCEPTED'),
      }
    : null;
  const workflowTimelineSteps: MobileTimelineStep[] = [
    {
      key: 'proposal',
      title: 'Proposition',
      description: state.rejected
        ? 'La dernière proposition a été refusée.'
        : state.hasProposal
          ? 'Les conditions ont été envoyées.'
          : recruiter
            ? 'Préparez les conditions finales.'
            : 'En attente de la proposition.',
      status: state.rejected ? 'rejected' : state.hasProposal ? 'done' : 'current',
      options: recruiter && !state.paymentRequired && !state.fundsSecured ? [proposalAction] : undefined,
    },
    {
      key: 'agreement',
      title: 'Accord candidat',
      description: state.rejected
        ? 'Il faut échanger puis renvoyer une proposition.'
        : state.paymentRequired || state.fundsSecured || state.completed || state.released || state.invoices
          ? 'La proposition est acceptée.'
          : state.hasProposal
            ? candidate
              ? 'Vous pouvez accepter ou refuser.'
              : 'En attente de réponse du candidat.'
            : 'Visible après la proposition.',
      status: state.rejected
        ? 'locked'
        : state.paymentRequired || state.fundsSecured || state.completed || state.released || state.invoices
          ? 'done'
          : state.hasProposal
            ? 'current'
            : 'locked',
      options: candidateCanAnswerLatest ? [acceptAction, rejectAction] : undefined,
    },
    {
      key: 'confirm',
      title: 'Confirmation',
      description: state.fundsSecured || state.completed || state.released || state.invoices
        ? 'La mission est confirmée.'
        : state.paymentRequired
          ? recruiter
            ? 'Confirmez la mission.'
            : 'En attente de confirmation par l’établissement.'
          : 'Disponible après acceptation.',
      status: state.fundsSecured || state.completed || state.released || state.invoices
        ? 'done'
        : state.paymentRequired
          ? 'current'
          : 'locked',
      options: state.paymentRequired && recruiter ? [{
        label: 'Confirmer la mission',
        description: 'Passer à l’étape suivante.',
        disabled: Boolean(busyAction),
        busy: busyAction === 'secure',
        busyLabel: 'Confirmation...',
        onSelect: () => runAction('secure', '/payment/secure'),
      }] : undefined,
    },
    {
      key: 'complete',
      title: 'Fin de mission',
      description: state.completed || state.released || state.invoices
        ? 'La fin de mission est validée.'
        : state.fundsSecured
          ? recruiter
            ? 'Marquez la prestation réalisée.'
            : 'En attente de validation de fin de mission.'
          : 'Disponible après confirmation.',
      status: state.completed || state.released || state.invoices
        ? 'done'
        : state.fundsSecured
          ? 'current'
          : 'locked',
      options: state.fundsSecured && recruiter ? [{
        label: 'Marquer terminée',
        description: 'Valider la prestation.',
        disabled: Boolean(busyAction),
        busy: busyAction === 'complete',
        busyLabel: 'Validation...',
        onSelect: () => runAction('complete', '/mission/complete'),
      }] : undefined,
    },
    {
      key: 'release',
      title: 'Rétrocession',
      description: state.released || state.invoices
        ? 'La rétrocession est validée.'
        : state.completed
          ? recruiter
            ? 'Validez la rétrocession.'
            : 'En attente de validation par l’établissement.'
          : 'Disponible après fin de mission.',
      status: state.released || state.invoices
        ? 'done'
        : state.completed
          ? 'current'
          : 'locked',
      options: state.completed && recruiter ? [{
        label: 'Valider',
        description: 'Débloquer les justificatifs.',
        disabled: Boolean(busyAction),
        busy: busyAction === 'pay',
        busyLabel: 'Validation...',
        onSelect: focusRetrocessionForm,
      }] : undefined,
    },
    {
      key: 'invoices',
      title: 'Factures',
      description: state.invoices
        ? 'Les PDF sont disponibles.'
        : state.released
          ? 'Les PDF peuvent être générés.'
          : 'Disponibles en fin de parcours.',
      status: state.invoices ? 'done' : state.released ? 'current' : 'locked',
      options: state.invoices
        ? [
            {
              label: 'Facture recruteur',
              description: 'PDF établissement.',
              tone: 'light',
              disabled: Boolean(busyAction),
              busy: busyAction === 'download-recruiter',
              busyLabel: 'Téléchargement...',
              onSelect: () => void downloadInvoice('recruiter'),
            },
            {
              label: `Justificatif ${candidateNoun(activeCandidateProfile)}`,
              description: `PDF ${candidateNoun(activeCandidateProfile)}.`,
              tone: 'light',
              disabled: Boolean(busyAction),
              busy: busyAction === 'download-candidate',
              busyLabel: 'Téléchargement...',
              onSelect: () => void downloadInvoice('candidate'),
            },
          ]
        : state.released
          ? [{
              label: 'Générer les factures',
              description: 'Créer les PDF.',
              disabled: Boolean(busyAction),
              busy: busyAction === 'invoices',
              busyLabel: 'Génération...',
              onSelect: () => runAction('invoices', '/invoices/generate'),
            }]
          : undefined,
    },
  ];
  const mobileActionStep = workflowTimelineSteps.find((step) => (
    step.options?.length && (step.status === 'current' || step.status === 'rejected')
  )) || workflowTimelineSteps.find((step) => step.options?.length);
  const mobileCurrentStep = workflowTimelineSteps.find((step) => step.status === 'current' || step.status === 'rejected')
    || [...workflowTimelineSteps].reverse().find((step) => step.status === 'done')
    || workflowTimelineSteps[0];
  const mobileNextStep = workflowTimelineSteps.find((step) => (
    step.key !== mobileCurrentStep?.key && (step.status === 'current' || step.status === 'waiting' || step.status === 'locked')
  )) || null;
  const headerWorkflowStep = isMobile || !desktopTimelineOpen ? mobileCurrentStep : null;

  return (
    <div ref={messageLayoutRef} className={`message-layout message-layout--editorial ${isMobile ? 'message-layout-mobile' : ''} ${isMobile && activeId ? 'message-layout-mobile-active' : ''}`}>
      {showConversationList ? <Card className="conversation-list">
        <div className="toolbar">
          <div>
            <span className="conversation-list-eyebrow">Votre messagerie</span>
            <h2>Les échanges.</h2>
            <div className="small">
              {conversations.length} {conversations.length === 1 ? 'échange' : 'échanges'}
            </div>
          </div>
        </div>
        <div className="conversation-mobile-search">
            <label className="sr-only" htmlFor="conversation-search">Rechercher une conversation</label>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></svg>
            <input
              id="conversation-search"
              type="search"
              autoComplete="off"
              value={conversationQuery}
              onChange={(event) => setConversationQuery(event.target.value)}
              placeholder="Rechercher une discussion"
            />
        </div>
        {error ? <Alert type="error">{error}</Alert> : null}
        <div className="conversation-items">
          {visibleConversations.map((conv) => {
            const last = conv.messages?.[0];
            const title = conv.establishment?.name || conv.mission?.title || 'Conversation';
            const preview = last?.body.startsWith(WORKFLOW_PREFIX) ? 'Mise a jour du suivi' : last?.body || 'Aucun message';
            const avatarProfile = conv.application?.candidate?.profile;
            const avatarSource = recruiter ? avatarProfile?.avatarUrl : (
              conv.establishment?.photos?.find((photo) => photo.isPrimary && photo.url)?.url
              || conv.establishment?.photos?.find((photo) => photo.url)?.url
              || conv.establishment?.logoUrl
            );
            const avatarName = recruiter ? profileName(avatarProfile) || title : title;
            return (
              <button
                key={conv.id}
                className={`conversation-button ${conv.id === activeId ? 'active' : ''}`}
                aria-current={conv.id === activeId ? 'true' : undefined}
                onClick={() => setActiveId(conv.id)}
              >
                <ProfileAvatar src={avatarSource} name={avatarName} className={`conversation-photo conversation-mobile-avatar${recruiter ? '' : ' conversation-photo--establishment'}`} decorative />
                <span className="conversation-mobile-content">
                  <span className="conversation-mobile-head">
                    <strong>{title}</strong>
                    <span>{formatDateTime(conv.lastMessageAt)}</span>
                  </span>
                  <span className="conversation-mobile-mission">{conv.mission?.title || conv.mission?.city || 'Mission'}</span>
                  <span className="conversation-mobile-preview">{preview}</span>
                </span>
              </button>
            );
          })}
          {visibleConversations.length === 0 ? (
            <div className="conversation-mobile-empty">
              <strong>{conversationQuery ? 'Aucune conversation trouvée' : 'Vos échanges commencent ici'}</strong>
              <span>{conversationQuery ? 'Essayez un nom, une ville ou une mission.' : 'Les discussions liées à vos missions apparaîtront ici.'}</span>
            </div>
          ) : null}
        </div>
      </Card> : null}

      {showMessagePane ? <Card className="message-pane">
        <div className="toolbar conversation-header">
          <div className="conversation-header-top">
            <div className="conversation-header-title-wrapper">
              {isMobile ? (
                <button
                  type="button"
                  className="conversation-back-button"
                  onClick={() => setActiveId(null)}
                  aria-label="Retour"
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="19" y1="12" x2="5" y2="12"></line>
                    <polyline points="12 19 5 12 12 5"></polyline>
                  </svg>
                </button>
              ) : null}
              {active ? <ProfileAvatar src={activeConversationPhoto} name={activeConversationName} className={`conversation-photo conversation-header-photo${recruiter ? '' : ' conversation-photo--establishment'}`} decorative /> : null}
              <div className="conversation-title-meta">
                <h2 id={conversationTitleId}>{isMobile && active ? activeConversationName : active?.mission?.title || 'Conversation'}</h2>
                <div className="conversation-subtitle">{[isMobile ? active?.mission?.title : active?.establishment?.name, active?.mission?.city].filter(Boolean).join(' · ')}</div>
              </div>
            </div>
            
          </div>

          <div className="conversation-header-actions">
            {isMobile && mobileActionStep?.options?.length ? (
              <MobileWorkflowHeaderAction step={mobileActionStep} />
            ) : null}

            {!isMobile && !desktopTimelineOpen ? (
              <Button
                type="button"
                variant="light"
                className="conversation-action-toggle desktop-timeline-toggle"
                aria-expanded={desktopTimelineOpen}
                onClick={() => setDesktopTimelineOpen(true)}
              >
                Voir le suivi <span aria-hidden="true">↗</span>
              </Button>
            ) : null}
          </div>
        </div>

        <div className="conversation-context">
          <div className="conversation-status-badge">
            <Badge tone={state.rejected ? 'danger' : state.fundsSecured || state.released ? 'success' : 'neutral'}>{currentStatus}</Badge>
          </div>
          {headerWorkflowStep ? <DesktopWorkflowHeaderStep step={headerWorkflowStep} /> : null}
          {isMobile && (
            <Button type="button" variant="light" className="conversation-action-toggle"
              aria-expanded={mobileOptionsOpen} onClick={() => setMobileOptionsOpen(open => !open)}>
              {mobileOptionsOpen ? 'Fermer le suivi' : 'Voir le suivi'}<ChevronDown size={15} aria-hidden="true" />
            </Button>
          )}
        </div>

        {isMobile && mobileOptionsOpen ? (
          <MobileWorkflowMenu
            status={currentStatus}
            steps={workflowTimelineSteps}
            currentStep={mobileCurrentStep}
            nextStep={mobileNextStep}
            refreshAction={refreshAction}
            withdrawAction={withdrawAction}
            onClose={() => setMobileOptionsOpen(false)}
          />
        ) : null}

        {!showConversationList && error ? <Alert type="error">{error}</Alert> : null}

        {!isMobile && desktopTimelineOpen ? (
          <DesktopWorkflowTimeline
            steps={workflowTimelineSteps}
            refreshAction={refreshAction}
            withdrawAction={withdrawAction}
            onCollapse={() => setDesktopTimelineOpen(false)}
          />
        ) : null}

        <div className="messages">
          {recruiter && !state.paymentRequired && !state.fundsSecured ? (
            <WorkflowComposer
              open={proposalOpen}
              proposal={proposal}
              disabled={busyAction === 'proposal'}
              hasProposal={state.hasProposal}
              onOpen={() => setProposalOpen(true)}
              onCancel={() => setProposalOpen(false)}
              onChange={(next) => setProposal((prev) => ({ ...prev, ...next }))}
              onSubmit={submitProposal}
              candidateLabel={candidateWithArticle(activeCandidateProfile)}
            />
          ) : null}

          <div
            className="message-log"
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-labelledby={conversationTitleId}
          >
            {messages.map((m, index) => {
              const workflow = parseWorkflow(m);
              if (workflow) {
                return (
                  <WorkflowMessageCard
                    key={m.id}
                    workflow={workflow}
                    createdAt={m.createdAt}
                    active={active}
                    candidateProfile={activeCandidateProfile}
                    candidateCanAnswer={candidate && workflow.kind === 'FINAL_PROPOSAL' && !state.paymentRequired && !state.fundsSecured && !state.rejected}
                    recruiterCanSecure={recruiter && workflow.kind === 'PAYMENT_REQUIRED' && !state.fundsSecured}
                    recruiterCanComplete={recruiter && workflow.kind === 'FUNDS_SECURED' && !state.completed}
                    recruiterCanPay={recruiter && workflow.kind === 'MISSION_COMPLETED' && !state.released}
                    canGenerateInvoices={workflow.kind === 'PAYMENT_RELEASED' && !state.invoices}
                    canDownloadInvoices={workflow.kind === 'INVOICES_GENERATED'}
                    busyAction={busyAction}
                    onAccept={() => runAction('accept', '/proposal/accept')}
                    onReject={() => runAction('reject', '/proposal/reject')}
                    onSecure={() => runAction('secure', '/payment/secure')}
                    onComplete={() => runAction('complete', '/mission/complete')}
                    onPay={(payload) => runAction('pay', '/payment/release', payload)}
                    onGenerateInvoices={() => runAction('invoices', '/invoices/generate')}
                    onDownloadRecruiter={() => void downloadInvoice('recruiter')}
                    onDownloadCandidate={() => void downloadInvoice('candidate')}
                  />
                );
              }

              const mine = m.senderUserId === user?.id;
              const system = m.messageType === 'SYSTEM';
              const senderProfile = m.sender?.profile
                || (m.senderUserId === active?.candidateUserId ? activeCandidateProfile : null)
                || messages.find((message) => message.senderUserId === m.senderUserId && message.sender?.profile)?.sender?.profile;
              const senderName = profileName(senderProfile) || (mine ? 'Vous' : active?.establishment?.name || 'Interlocuteur');
              const date = isMobile && !system ? new Date(m.createdAt) : null;
              const bubble = (
                <div key={m.id} className={`message ${mine ? 'mine' : ''} ${system ? 'system' : ''} ${m.localStatus === 'pending' ? 'pending' : ''}`}>
                  <div>{m.body}</div>
                  <div className="small">{m.localStatus === 'pending' ? 'Envoi…' : date
                    ? <time dateTime={m.createdAt}>{chatTime.format(date)}</time>
                    : formatDateTime(m.createdAt)}</div>
                </div>
              );
              if (system) return bubble;
              const previous = messages[index - 1];
              const showDate = date && (!previous || previous.messageType === 'SYSTEM'
                || date.toDateString() !== new Date(previous.createdAt).toDateString());
              return (
                <Fragment key={m.id}>
                  {showDate && <time className="conversation-day" dateTime={m.createdAt}>{chatDay.format(date)}</time>}
                  <div className={`message-row${mine ? ' mine' : ''}`}>
                    <ProfileAvatar src={senderProfile?.avatarUrl} name={senderName} className="conversation-photo message-sender-photo" />
                    {bubble}
                  </div>
                </Fragment>
              );
            })}
            <div ref={messagesEndRef} aria-hidden="true" />
          </div>
        </div>

        <form className="message-form" onSubmit={send} aria-busy={sendingMessage}>
          <label className="sr-only" htmlFor={composerId}>Message</label>
          <Textarea
            id={composerId}
            name="message"
            value={body}
            aria-describedby={composerHelpId}
            onChange={(e) => setBody(e.target.value)}
            placeholder={isMobile ? 'Écrire un message…' : 'Écrire un message...'}
          />
          <span id={composerHelpId} className="sr-only">Saisissez votre message, puis activez Envoyer.</span>
          <Button disabled={!body.trim() || sendingMessage}>
            {isMobile && <ArrowUp aria-hidden="true" size={21} />}
            <span className={isMobile ? 'sr-only' : undefined}>{sendingMessage ? 'Envoi…' : 'Envoyer'}</span>
          </Button>
        </form>
      </Card> : null}
    </div>
  );
}

function MobileWorkflowHeaderAction({
  step,
}: {
  step: MobileTimelineStep;
}) {
  return (
    <div className="mobile-workflow-header-action" aria-label={`Action ${step.title}`}>
      <span>{step.title}</span>
      <div>
        {step.options?.map((option) => (
          <button
            key={option.label}
            type="button"
            className={`mobile-workflow-header-button ${option.tone ? `is-${option.tone}` : ''}`}
            disabled={option.disabled || option.busy}
            onClick={option.onSelect}
          >
            {option.busy && option.busyLabel ? option.busyLabel : option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function WorkflowComposer({
  open,
  proposal,
  disabled,
  hasProposal,
  onOpen,
  onCancel,
  onChange,
  onSubmit,
  candidateLabel,
}: {
  open: boolean;
  proposal: ProposalForm;
  disabled: boolean;
  hasProposal: boolean;
  onOpen: () => void;
  onCancel: () => void;
  onChange: (next: Partial<ProposalForm>) => void;
  onSubmit: (e: FormEvent) => void;
  candidateLabel: string;
}) {
  if (!open) {
    return (
      <div className="workflow-card workflow-composer-card workflow-composer-prompt">
        <div>
          <Badge>{hasProposal ? 'Proposition envoyée' : 'Prochaine étape'}</Badge>
          <h3>{hasProposal ? 'Envoyer une nouvelle proposition finale' : 'Formaliser une proposition finale'}</h3>
          <p>La proposition apparaîtra dans le fil avec les boutons d'acceptation côté {candidateLabel}.</p>
        </div>
        <div className="actions">
          <Button onClick={onOpen}>{hasProposal ? 'Modifier la proposition' : 'Envoyer une proposition'}</Button>
        </div>
      </div>
    );
  }

  return (
    <form className="workflow-card workflow-form workflow-composer-card" onSubmit={onSubmit}>
      <div>
        <Badge>Proposition finale</Badge>
        <h3>Détails de l'accord</h3>
      </div>
      <Field label="Pourcentage de rétrocession">
        <Input type="number" min="1" max="100" required value={proposal.retrocessionPercentage} onChange={(e) => onChange({ retrocessionPercentage: e.target.value })} />
      </Field>
      <div className="form-row">
        <Field label="Date début">
          <Input type="date" value={proposal.startDate} onChange={(e) => onChange({ startDate: e.target.value })} />
        </Field>
        <Field label="Date fin">
          <Input type="date" value={proposal.endDate} onChange={(e) => onChange({ endDate: e.target.value })} />
        </Field>
      </div>
      <div className="form-row">
        <Field label="Heure début">
          <Input type="time" value={proposal.startTime} onChange={(e) => onChange({ startTime: e.target.value })} />
        </Field>
        <Field label="Heure fin">
          <Input type="time" value={proposal.endTime} onChange={(e) => onChange({ endTime: e.target.value })} />
        </Field>
      </div>
      <Field label="Conditions / notes">
        <Textarea value={proposal.notes} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Consignes, contact sur place, conditions particulières..." />
      </Field>
      <div className="actions">
        <Button disabled={disabled}>{disabled ? 'Envoi...' : 'Publier dans le chat'}</Button>
        <Button type="button" variant="light" onClick={onCancel}>Annuler</Button>
      </div>
    </form>
  );
}

function MobileWorkflowMenu({
  status,
  steps,
  currentStep,
  nextStep,
  refreshAction,
  withdrawAction,
  onClose,
}: {
  status: string;
  steps: MobileTimelineStep[];
  currentStep?: MobileTimelineStep;
  nextStep?: MobileTimelineStep | null;
  refreshAction: MobileWorkflowOption;
  withdrawAction?: MobileWorkflowOption | null;
  onClose: () => void;
}) {
  return (
    <div className="mobile-workflow-menu">
      <div className="mobile-workflow-menu-head">
        <div>
          <span>Suivi</span>
          <strong>{status}</strong>
        </div>
        <button type="button" className="mobile-workflow-close" aria-label="Fermer les options" onClick={onClose}>
          ×
        </button>
      </div>
      {currentStep ? (
        <div className={`mobile-workflow-current is-${currentStep.status}`}>
          <div className="mobile-workflow-current-title">
            <span>Étape actuelle</span>
            <strong>{currentStep.title}</strong>
          </div>
          <p>{currentStep.description}</p>
          <div className="mobile-workflow-current-grid">
            {currentStep.options?.length ? currentStep.options.map((option) => (
              <div key={option.label}>
                <span>Action attendue</span>
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </div>
            )) : (
              <div>
                <span>Action attendue</span>
                <strong>Aucune action immédiate</strong>
                <small>Le suivi se mettra à jour dès qu'une nouvelle validation sera effectuée.</small>
              </div>
            )}
          </div>
          {nextStep ? (
            <div className="mobile-workflow-current-next">
              <span>Suite</span>
              <strong>{nextStep.title}</strong>
              <small>{nextStep.description}</small>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="mobile-workflow-timeline">
        {steps.map((step) => (
          <div key={step.key} className={`mobile-timeline-step is-${step.status}`}>
            <div className="mobile-timeline-marker" aria-hidden="true" />
            <div className="mobile-timeline-content">
              <div className="mobile-timeline-title">
                <strong>{step.title}</strong>
                <span>{timelineStatusLabel(step.status)}</span>
              </div>
              <p>{step.description}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mobile-workflow-footer">
        <MobileWorkflowOptionButton option={refreshAction} onClose={onClose} />
        {withdrawAction ? (
          <div style={{ marginTop: 8 }}>
            <MobileWorkflowOptionButton option={withdrawAction} onClose={onClose} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function timelineStatusLabel(status: MobileTimelineStep['status']) {
  const labels: Record<MobileTimelineStep['status'], string> = {
    done: 'Fait',
    current: 'En cours',
    waiting: 'Attente',
    locked: 'À venir',
    rejected: 'Refusé',
  };
  return labels[status];
}

function MobileWorkflowOptionButton({
  option,
  onClose,
}: {
  option: MobileWorkflowOption;
  onClose: () => void;
}) {
  return (
    <button
      type="button"
      className={`mobile-workflow-option ${option.tone ? `is-${option.tone}` : ''}`}
      disabled={option.disabled || option.busy}
      onClick={() => {
        onClose();
        option.onSelect();
      }}
    >
      <strong>{option.busy && option.busyLabel ? option.busyLabel : option.label}</strong>
      <span>{option.description}</span>
    </button>
  );
}

function DesktopWorkflowTimeline({
  steps,
  refreshAction,
  withdrawAction,
  onCollapse,
}: {
  steps: MobileTimelineStep[];
  refreshAction: MobileWorkflowOption;
  withdrawAction?: MobileWorkflowOption | null;
  onCollapse: () => void;
}) {
  return (
    <div className="desktop-workflow-timeline" aria-label="Suivi de mission">
      <div className="desktop-workflow-head">
        <div>
          <span>Parcours de mission</span>
          <strong>Suivi opérationnel</strong>
        </div>
        <div className="desktop-workflow-head-actions">
          {withdrawAction ? (
            <button
              type="button"
              className="desktop-workflow-withdraw-button"
              disabled={withdrawAction.disabled}
              onClick={withdrawAction.onSelect}
            >
              {withdrawAction.label}
            </button>
          ) : null}
          <button
            type="button"
            className="desktop-workflow-refresh-button"
            disabled={refreshAction.disabled || refreshAction.busy}
            onClick={refreshAction.onSelect}
          >
            {refreshAction.busy && refreshAction.busyLabel ? refreshAction.busyLabel : refreshAction.label}
          </button>
          <button
            type="button"
            className="desktop-workflow-collapse-button"
            aria-label="Replier le suivi"
            onClick={onCollapse}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
      <div className="desktop-workflow-steps">
        {steps.map((step) => (
          <div key={step.key} className={`desktop-workflow-step is-${step.status}`}>
            <div className="desktop-workflow-marker" aria-hidden="true" />
            <div className="desktop-workflow-copy">
              <div className="desktop-workflow-title">
                <strong>{step.title}</strong>
                <span>{timelineStatusLabel(step.status)}</span>
              </div>
              <p>{step.description}</p>
              {step.options?.length ? (
                <div className="desktop-workflow-actions">
                  {step.options.map((option) => (
                    <MobileWorkflowOptionButton key={option.label} option={option} onClose={() => undefined} />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DesktopWorkflowHeaderStep({ step }: { step: MobileTimelineStep }) {
  return (
    <div className={`desktop-workflow-header-step is-${step.status}`} aria-label={`Etape de suivi: ${step.title}`}>
      <div className="desktop-workflow-marker" aria-hidden="true" />
      <div className="desktop-workflow-copy">
        <div className="desktop-workflow-title">
          <strong>{step.title}</strong>
          <span>{timelineStatusLabel(step.status)}</span>
        </div>
        <p>{step.description}</p>
      </div>
    </div>
  );
}

function WorkflowStepPanel({
  state,
  recruiter,
  busyAction,
  onSecure,
  onComplete,
  onPay,
  onGenerateInvoices,
  onDownloadRecruiter,
  onDownloadCandidate,
}: {
  state: {
    paymentRequired: boolean;
    fundsSecured: boolean;
    completed: boolean;
    released: boolean;
    invoices: boolean;
  };
  recruiter: boolean;
  busyAction: string | null;
  onSecure: () => void;
  onComplete: () => void;
  onPay: () => void;
  onGenerateInvoices: () => void;
  onDownloadRecruiter: () => void;
  onDownloadCandidate: () => void;
}) {
  if (state.invoices) {
    return (
      <div className="workflow-step-panel">
        <div>
          <strong>Factures disponibles</strong>
          <span>Les deux PDF de fin de mission sont prêts.</span>
        </div>
        <div className="actions">
          <Button variant="light" disabled={Boolean(busyAction)} onClick={onDownloadRecruiter}>
            {busyAction === 'download-recruiter' ? 'Téléchargement...' : 'Facture recruteur PDF'}
          </Button>
          <Button variant="light" disabled={Boolean(busyAction)} onClick={onDownloadCandidate}>
            {busyAction === 'download-candidate' ? 'Téléchargement...' : 'Justificatif mission PDF'}
          </Button>
        </div>
      </div>
    );
  }

  if (state.released) {
    return (
      <div className="workflow-step-panel">
        <div>
          <strong>Rétrocession validée</strong>
          <span>Les factures PDF peuvent maintenant être générées.</span>
        </div>
        <Button disabled={Boolean(busyAction)} onClick={onGenerateInvoices}>
          {busyAction === 'invoices' ? 'Génération...' : 'Générer les factures PDF'}
        </Button>
      </div>
    );
  }

  if (state.completed) {
    return (
      <div className="workflow-step-panel">
        <div>
          <strong>Mission terminée</strong>
          <span>{recruiter ? 'Validez la rétrocession pour débloquer les factures.' : "En attente de validation de la rétrocession par l'établissement."}</span>
        </div>
        {recruiter ? (
          <Button disabled={Boolean(busyAction)} onClick={onPay}>
            {busyAction === 'pay' ? 'Validation...' : 'Valider la rétrocession'}
          </Button>
        ) : null}
      </div>
    );
  }

  if (state.fundsSecured) {
    return (
      <div className="workflow-step-panel">
        <div>
          <strong>Mission confirmée</strong>
          <span>{recruiter ? 'Marquez la mission terminée une fois la prestation réalisée.' : "En attente de validation de fin de mission par l'établissement."}</span>
        </div>
        {recruiter ? (
          <Button disabled={Boolean(busyAction)} onClick={onComplete}>
            {busyAction === 'complete' ? 'Validation...' : 'Marquer la mission terminée'}
          </Button>
        ) : null}
      </div>
    );
  }

  if (state.paymentRequired) {
    return (
      <div className="workflow-step-panel">
        <div>
          <strong>Accord accepté</strong>
          <span>{recruiter ? 'Confirmez la mission pour passer à l’étape suivante.' : "En attente de confirmation de la mission par l'établissement."}</span>
        </div>
        {recruiter ? (
          <Button disabled={Boolean(busyAction)} onClick={onSecure}>
            {busyAction === 'secure' ? 'Confirmation...' : 'Confirmer la mission'}
          </Button>
        ) : null}
      </div>
    );
  }

  return null;
}

function WorkflowMessageCard({
  workflow,
  createdAt,
  active,
  candidateProfile,
  candidateCanAnswer,
  recruiterCanSecure,
  recruiterCanComplete,
  recruiterCanPay,
  canGenerateInvoices,
  canDownloadInvoices,
  busyAction,
  onAccept,
  onReject,
  onSecure,
  onComplete,
  onPay,
  onGenerateInvoices,
  onDownloadRecruiter,
  onDownloadCandidate,
}: {
  workflow: WorkflowPayload;
  createdAt: string;
  active: ConversationWithLast | null;
  candidateProfile?: Pick<Profile, 'candidateGender'> | null;
  candidateCanAnswer: boolean;
  recruiterCanSecure: boolean;
  recruiterCanComplete: boolean;
  recruiterCanPay: boolean;
  canGenerateInvoices: boolean;
  canDownloadInvoices: boolean;
  busyAction: string | null;
  onAccept: () => void;
  onReject: () => void;
  onSecure: () => void;
  onComplete: () => void;
  onPay: (payload: ReleasePaymentPayload) => void;
  onGenerateInvoices: () => void;
  onDownloadRecruiter: () => void;
  onDownloadCandidate: () => void;
}) {
  const proposal = workflow.proposal;
  const retrocession = proposal?.compensationMode === 'RETROCESSION';
  const candidateLabel = candidateWithArticle(candidateProfile);
  const candidateHasLabel = candidateHas(candidateProfile);
  const candidateNounLabel = candidateNoun(candidateProfile);
  const candidateTargetLabel = candidateContractedArticle(candidateProfile);

  return (
    <div className="workflow-card">
      <div className="workflow-card-head">
        <Badge tone={workflow.kind === 'PROPOSAL_REJECTED' ? 'danger' : workflow.kind === 'FINAL_PROPOSAL' ? 'warning' : 'success'}>
          {workflowLabel(workflow.kind)}
        </Badge>
        <span className="small">{formatDateTime(createdAt)}</span>
      </div>

      {workflow.kind === 'FINAL_PROPOSAL' && proposal ? (
        <>
          <h3>{active?.mission?.title || 'Mission'}</h3>
          <div className="workflow-summary">
            <div><span>Rémunération</span><strong>{formatCompensation({
              compensationMode: proposal.compensationMode,
              retrocessionPercentage: proposal.retrocessionPercentage,
              compensationAmount: proposal.amount,
              compensationCurrency: proposal.currency || 'EUR',
            })}</strong></div>
            <div><span>Date</span><strong>{proposal.startDate ? formatDate(proposal.startDate) : '-'}</strong></div>
            <div><span>Horaire</span><strong>{proposal.startTime || '-'} {proposal.endTime ? `- ${proposal.endTime}` : ''}</strong></div>
            <div><span>Modalité</span><strong>{retrocession ? 'Rétrocession après encaissement' : 'Bloqué par MédiLink'}</strong></div>
          </div>
          {proposal.notes ? <p>{proposal.notes}</p> : null}
          {candidateCanAnswer ? (
            <div className="actions">
              <Button variant="success" disabled={Boolean(busyAction)} onClick={onAccept}>{busyAction === 'accept' ? 'Acceptation...' : 'Accepter'}</Button>
              <Button variant="danger" disabled={Boolean(busyAction)} onClick={onReject}>{busyAction === 'reject' ? 'Refus...' : 'Refuser'}</Button>
            </div>
          ) : null}
        </>
      ) : null}

      {workflow.kind === 'PAYMENT_REQUIRED' ? (
        <>
          <h3>{retrocession ? 'Accord accepté' : 'Paiement requis'}</h3>
          <p>{retrocession ? `${candidateHasLabel} accepte la rétrocession d'honoraires. Le recruteur peut confirmer la mission et suivre le règlement selon les honoraires encaissés.` : `${candidateHasLabel} accepte. Le recruteur doit payer maintenant pour confirmer la mission ; MédiLink conserve les fonds jusqu'à la fin.`}</p>
          {recruiterCanSecure ? (
            <div className="actions">
              <Button disabled={Boolean(busyAction)} onClick={onSecure}>{busyAction === 'secure' ? 'Confirmation...' : retrocession ? 'Confirmer la mission' : 'Payer et confirmer'}</Button>
            </div>
          ) : null}
          <div className="workflow-next-step">
            <strong>Factures PDF</strong>
            <span>Disponibles après confirmation de la mission, fin de mission, puis validation de la rétrocession.</span>
          </div>
        </>
      ) : null}

      {workflow.kind === 'PROPOSAL_REJECTED' ? (
        <>
          <h3>Proposition refusée</h3>
          <p>La proposition finale a été refusée. Le recruteur peut discuter avec {candidateLabel} puis envoyer une nouvelle proposition.</p>
        </>
      ) : null}

      {workflow.kind === 'FUNDS_SECURED' ? (
        <>
          <h3>Mission confirmée</h3>
          <p>{retrocession ? "La mission est confirmée avec une rémunération en rétrocession d'honoraires." : `Le paiement du recruteur est sécurisé par MédiLink. Les fonds seront libérés ${candidateTargetLabel} après validation de la fin de mission.`}</p>
          {recruiterCanComplete ? (
            <div className="actions">
              <Button disabled={Boolean(busyAction)} onClick={onComplete}>{busyAction === 'complete' ? 'Validation...' : 'Marquer la mission terminée'}</Button>
            </div>
          ) : null}
        </>
      ) : null}

      {workflow.kind === 'MISSION_COMPLETED' ? (
        <>
          <h3>Mission terminée</h3>
          <p>{retrocession ? "La fin de mission a été validée. La rétrocession d'honoraires peut maintenant être confirmée." : `La fin de mission a été validée. Le paiement sécurisé peut maintenant être libéré ${candidateTargetLabel}.`}</p>
          {recruiterCanPay ? (
            retrocession ? (
              <RetrocessionReleaseForm
                percentage={proposal?.retrocessionPercentage || 0}
                currency={proposal?.currency || 'EUR'}
                busy={busyAction === 'pay'}
                onSubmit={onPay}
              />
            ) : (
              <div className="actions">
                <Button disabled={Boolean(busyAction)} onClick={() => onPay({ candidateAmountCents: Math.round((proposal?.amount || 0) * 100) })}>{busyAction === 'pay' ? 'Validation...' : 'Libérer le paiement'}</Button>
              </div>
            )
          ) : null}
        </>
      ) : null}

      {workflow.kind === 'PAYMENT_RELEASED' ? (
        <>
          <h3>{retrocession ? 'Rétrocession validée' : 'Paiement libéré'}</h3>
          <p>{retrocession ? "La rétrocession d'honoraires a été validée. Les justificatifs peuvent être générés." : `Les fonds ont été libérés ${candidateTargetLabel}. Les factures et justificatifs peuvent être générés.`}</p>
          {canGenerateInvoices ? (
            <div className="actions">
              <Button disabled={Boolean(busyAction)} onClick={onGenerateInvoices}>{busyAction === 'invoices' ? 'Génération...' : 'Générer les factures'}</Button>
            </div>
          ) : null}
        </>
      ) : null}

      {workflow.kind === 'INVOICES_GENERATED' ? (
        <>
          <h3>Factures disponibles</h3>
          <p>Les documents de fin de mission sont disponibles pour les deux parties.</p>
          {canDownloadInvoices ? (
            <div className="actions">
              <Button variant="light" disabled={Boolean(busyAction)} onClick={onDownloadRecruiter}>
                {busyAction === 'download-recruiter' ? 'Téléchargement...' : 'Facture recruteur PDF'}
              </Button>
              <Button variant="light" disabled={Boolean(busyAction)} onClick={onDownloadCandidate}>
                {busyAction === 'download-candidate' ? 'Téléchargement...' : `Justificatif ${candidateNounLabel} PDF`}
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function todayInputValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function RetrocessionReleaseForm({
  percentage,
  currency,
  busy,
  onSubmit,
}: {
  percentage: number;
  currency: string;
  busy: boolean;
  onSubmit: (payload: ReleasePaymentPayload) => void;
}) {
  const [grossAmount, setGrossAmount] = useState('');
  const [candidateAmount, setCandidateAmount] = useState('');
  const [paidAt, setPaidAt] = useState(todayInputValue);
  const [notes, setNotes] = useState('');
  const gross = Number(grossAmount.replace(',', '.'));
  const candidate = Number(candidateAmount.replace(',', '.'));
  const grossValid = percentage <= 0 || (Number.isFinite(gross) && gross > 0);
  const valid = grossValid && Number.isFinite(candidate) && candidate > 0 && Boolean(paidAt);

  function updateGross(value: string) {
    setGrossAmount(value);
    const parsed = Number(value.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= 0 && percentage > 0) {
      setCandidateAmount((parsed * percentage / 100).toFixed(2));
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) return;
    onSubmit({
      grossHonorariaCents: Number.isFinite(gross) && gross > 0 ? Math.round(gross * 100) : undefined,
      candidateAmountCents: Math.round(candidate * 100),
      paidAt,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <form id="retrocession-release-form" className="workflow-form retrocession-release-form" onSubmit={submit}>
      <div className="retrocession-release-heading">
        <div>
          <strong>Valider le règlement réel</strong>
          <span>Le montant final sera enregistré dans le suivi de cette mission.</span>
        </div>
        <Badge tone="neutral">Taux convenu : {percentage}%</Badge>
      </div>
      <div className="form-row">
        <Field label={`Honoraires encaissés (${currency})`}>
          <Input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            required={percentage > 0}
            value={grossAmount}
            onChange={(event) => updateGross(event.target.value)}
            placeholder="Ex. 1 500,00"
          />
        </Field>
        <Field label={`Rétrocession versée (${currency})`}>
          <Input
            type="number"
            min="0.01"
            step="0.01"
            inputMode="decimal"
            required
            value={candidateAmount}
            onChange={(event) => setCandidateAmount(event.target.value)}
            placeholder="Montant réellement versé"
          />
        </Field>
      </div>
      <div className="form-row">
        <Field label="Date d’encaissement">
          <Input type="date" required max={todayInputValue()} value={paidAt} onChange={(event) => setPaidAt(event.target.value)} />
        </Field>
        <Field label="Note interne">
          <Input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Optionnel" />
        </Field>
      </div>
      <div className="retrocession-release-footer">
        <span>Vérifiez le montant après éventuels ajustements avant de confirmer.</span>
        <Button type="submit" disabled={busy || !valid}>
          {busy ? 'Validation...' : 'Valider la rétrocession'}
        </Button>
      </div>
    </form>
  );
}
