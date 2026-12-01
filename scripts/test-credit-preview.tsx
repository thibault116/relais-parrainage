import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {RolePreviewProvider,previewMember} from '../app/components/role-preview';
import {AdminMonetization} from '../app/components/admin-monetization';
import {OwnerPlanBadge} from '../app/components/owner-billing';
for(const role of ['mentor','beginner'] as const){
 const profile=previewMember(role);
 assert.equal(profile.role,role);assert.equal(profile.id,'preview-member');
 assert.equal(profile.photo,undefined);assert.equal(profile.banner,undefined);assert.equal(profile.questionnaire,undefined);
 const html=renderToStaticMarkup(<RolePreviewProvider role={role}><OwnerPlanBadge enabled/><AdminMonetization dedicated/></RolePreviewProvider>);
 assert.match(html,/0 crédits/);assert.match(html,/Pack Découverte/);
 for(const privateText of ['Tarifs définitifs','10 000 crédits','Compte admin','Mes paiements réels'])assert.ok(!html.includes(privateText),privateText);
 const payouts=renderToStaticMarkup(<RolePreviewProvider role={role}><AdminMonetization initialTab="payouts"/></RolePreviewProvider>);
 assert.ok(!payouts.includes('IBAN'));
}
console.log('PASS: both role previews use synthetic profiles and balances, BF-only offers, no private offers or bank details.');
