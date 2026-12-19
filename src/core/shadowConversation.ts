import type { NikolaChatMessage } from '../types/transmission';

type Identity = Pick<NikolaChatMessage,'role'|'aiIdentity'|'avatarKey'|'notificationMeta'>;

/** UI projection only. Never delete or rewrite historical messages. Explicit identity wins over avatar. */
export function isShadowConversationMessage(message: Identity): boolean {
  if (message.role === 'user') return true;
  if (message.notificationMeta || message.role === 'system') return false;
  if (message.aiIdentity) return message.aiIdentity === 'linux_shadow_si_vm';
  return message.avatarKey === 'avatar_shadow';
}
