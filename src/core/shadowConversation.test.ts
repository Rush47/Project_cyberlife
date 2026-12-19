import test from 'node:test';
import assert from 'node:assert/strict';
import { isShadowConversationMessage } from './shadowConversation.ts';

test('chat-only view displays only operator and Shadow, with explicit identities taking priority',()=>{
  assert.equal(isShadowConversationMessage({role:'user',avatarKey:'avatar_operator'}),true);
  assert.equal(isShadowConversationMessage({role:'nikola',aiIdentity:'linux_shadow_si_vm',avatarKey:'avatar_shadow'}),true);
  assert.equal(isShadowConversationMessage({role:'nikola',avatarKey:'avatar_shadow'}),true);
  assert.equal(isShadowConversationMessage({role:'nikola',aiIdentity:'nikola',avatarKey:'avatar_shadow'}),false);
  assert.equal(isShadowConversationMessage({role:'nikola',aiIdentity:'aegis2',avatarKey:'avatar_shadow'}),false);
  assert.equal(isShadowConversationMessage({role:'system',avatarKey:'avatar_shadow'}),false);
});
