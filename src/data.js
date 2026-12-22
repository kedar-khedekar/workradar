// Mock data for a fictional checkout team. Times are [day offset from today, "HH:MM"].
(() => {
  const WR = (globalThis.WR ??= {});
  WR.people = [
    { id: 'ananya', name: 'Ananya Rao', role: 'Backend' },
    { id: 'dev', name: 'Dev Menon', role: 'Frontend' },
    { id: 'farah', name: 'Farah Khan', role: 'QA' },
    { id: 'imran', name: 'Imran Shaikh', role: 'Site reliability' },
    { id: 'meera', name: 'Meera Iyer', role: 'Mobile' },
    { id: 'rohit', name: 'Rohit Nair', role: 'Backend' },
    { id: 'you', name: 'You', role: 'Manager' },
  ];
  // impact: production | customer | release | internal
  // blocks: people who cannot continue until this item is resolved, and the work they are stuck on
  WR.items = [
    { id: 'INC-208', source: 'Slack', where: '#checkout-alerts', title: 'Card payments failing for some customers', impact: 'production', owner: 'imran', since: [0, '09:42'], due: [0, '11:00'], blocks: [], related: ['SUP-31'],
      body: 'About 8% of card payments have failed since 09:42. UPI and wallets are fine. Imran is checking the payment gateway certificate and will post the next update by 11:00.', next: 'Get an update from Imran before 11:00.' },
    { id: 'PR-1841', source: 'GitHub', where: 'checkout-api', title: 'Refund API change is waiting for a reviewer', impact: 'release', owner: null, since: [-1, '08:30'], due: [0, '17:00'], blocks: [{ who: 'dev', on: 'CHK-398' }, { who: 'farah', on: 'CHK-405' }], related: ['CHK-398', 'CHK-405'],
      body: 'Rohit opened this pull request yesterday morning. All automated checks pass, but no reviewer is assigned. The refund screen and the regression test both need it merged.', next: 'Assign a reviewer who knows the refund API.' },
    { id: 'EM-77', source: 'Email', where: 'From: Partner bank operations', title: 'Bank needs sign-off on the settlement time change', impact: 'customer', owner: null, since: [-1, '16:05'], due: [0, '13:00'], blocks: [], related: [],
      body: 'The bank wants to move the daily settlement file from 23:00 to 22:00, starting tonight. They need a yes or no by 13:00. If we miss it, merchants could be paid a day late.', next: 'Decide yourself, or assign someone who can confirm the 22:00 file is ready.' },
    { id: 'CHK-412', source: 'Jira', where: 'Checkout board', title: 'Staging database access for Meera', impact: 'release', owner: 'imran', since: [-2, '09:20'], due: [1, '12:00'], blocks: [{ who: 'meera', on: 'CHK-390' }], related: ['CHK-390'],
      body: 'Meera needs read access to the staging database to reproduce the saved-card crash. The request is with Imran, who is busy with the payment incident.', next: 'Ask someone else with admin access to approve it while Imran handles the incident.' },
    { id: 'CHK-398', source: 'Jira', where: 'Checkout board', kind: 'work', title: 'Refund status screen for release 4.8', impact: 'release', owner: 'dev', since: [0, '09:00'], due: [0, '18:00'], blocks: [], related: ['PR-1841'],
      body: 'The screen is built. Dev can connect it as soon as the refund API change is merged.', next: 'Unblock the refund API review first.' },
    { id: 'CHK-405', source: 'Jira', where: 'Checkout board', kind: 'work', title: 'Regression test for release 4.8', impact: 'release', owner: 'farah', since: [0, '09:00'], due: [0, '17:30'], blocks: [], related: ['PR-1841'],
      body: '42 of 60 test cases are done. The remaining 18 cover refunds and need the refund API change.', next: 'Unblock the refund API review first.' },
    { id: 'CHK-390', source: 'Jira', where: 'Checkout board', kind: 'work', title: 'Android app crashes when opening saved cards', impact: 'customer', owner: 'meera', since: [0, '08:40'], due: [1, '10:00'], blocks: [], related: ['CHK-412'],
      body: 'The crash affects Android 12 users with more than five saved cards. Meera has a likely fix but cannot confirm it without staging access.', next: 'Get Meera staging access today.' },
    { id: 'CHK-377', source: 'Jira', where: 'Checkout board', kind: 'work', title: 'Automatic retry for UPI payments', impact: 'release', owner: 'ananya', since: [0, '09:10'], due: [1, '12:00'], blocks: [], related: [],
      body: 'Coding is finished. Ananya is writing tests and expects to open a pull request this afternoon.', next: 'No action needed. On track.' },
    { id: 'PR-1838', source: 'GitHub', where: 'checkout-web', title: 'Security update for the login library', impact: 'customer', owner: 'ananya', since: [0, '05:50'], due: [1, '18:00'], blocks: [], related: [],
      body: 'Fixes a known vulnerability in the login library. Ananya is the reviewer. The change is small and all checks pass.', next: 'Ask Ananya to review it after the UPI tests.' },
    { id: 'SUP-31', source: 'Slack', where: '#support-escalations', title: '12 customers asked about failed payments this morning', impact: 'customer', owner: null, since: [0, '10:05'], due: [0, '15:00'], blocks: [], related: ['INC-208'],
      body: 'Support wants a short reply they can send to customers whose card payment failed. All 12 messages arrived after 09:42.', next: 'Assign someone to write the reply once the cause is known.' },
    { id: 'EM-81', source: 'Email', where: 'From: Farah Khan', title: 'Leave request for three days next week', impact: 'internal', owner: 'you', since: [-1, '18:20'], due: [1, '18:00'], blocks: [], related: [],
      body: 'Farah would like three days off next week and has suggested Dev as cover for urgent test checks.', next: 'Approve or discuss with Farah.' },
    { id: 'EM-83', source: 'Email', where: 'From: Programme office', title: 'Planning inputs for next quarter', impact: 'internal', owner: 'you', since: [-1, '11:00'], due: [2, '18:00'], blocks: [], related: [],
      body: 'The programme office needs your top three priorities and team capacity for next quarter.', next: 'Set aside 30 minutes tomorrow.' },
    { id: 'CHK-420', source: 'Jira', where: 'Checkout board', kind: 'work', title: 'Update Hindi text on the payment page', impact: 'internal', owner: 'dev', since: [-1, '15:00'], due: [2, '12:00'], blocks: [], related: [],
      body: 'Nine lines of text need updating. The translations are approved.', next: 'No action needed. Good filler while Dev is blocked.' },
    { id: 'SL-52', source: 'Slack', where: '#search-team', title: 'Search team asked about API rate limits', impact: 'internal', owner: 'rohit', since: [0, '09:35'], due: null, blocks: [], related: [],
      body: 'The search team wants to know how many requests per minute they can send to the checkout API.', next: 'Rohit can answer when he is free.' },
    { id: 'PR-1846', source: 'GitHub', where: 'checkout-web', title: 'Routine update of three libraries', impact: 'internal', owner: 'rohit', since: [0, '07:30'], due: null, blocks: [], related: [],
      body: 'An automated pull request that updates three development libraries. No customer impact.', next: 'Can wait until after the release.' },
  ];
  WR.events = [
    { at: [0, '08:40'], who: 'meera', text: 'reproduced the saved-card crash, but still needs staging access', id: 'CHK-390' },
    { at: [0, '09:15'], who: 'ananya', text: 'finished the saved-address fix and released it', done: true },
    { at: [0, '09:42'], who: null, text: 'Card payment failures started', id: 'INC-208' },
    { at: [0, '09:48'], who: 'imran', text: 'started investigating the payment failures', id: 'INC-208' },
    { at: [0, '10:05'], who: null, text: 'Support reported 12 customer questions about failed payments', id: 'SUP-31' },
    { at: [0, '10:20'], who: 'farah', text: 'completed 42 of 60 release tests', id: 'CHK-405' },
    { at: [0, '11:10'], who: 'imran', text: 'found the cause: an expired gateway certificate', id: 'INC-208' },
    { at: [0, '14:20'], who: 'ananya', text: 'opened the UPI retry change for review', id: 'CHK-377' },
  ];
  // Written by Claude in advance for the unchanged 10:30 demo data, so the demo works without an API key.
  WR.sampleBrief = {
    headline: 'Card payments are failing, and one review is holding up today’s release.',
    points: [
      { text: 'Imran is on the payment failures. About 8% of card payments have failed since 09:42, so get an update before 11:00.', ids: ['INC-208'] },
      { text: 'The refund API change has waited 26 hours without a reviewer. Dev and Farah can’t finish release 4.8 until it is merged.', ids: ['PR-1841', 'CHK-398', 'CHK-405'] },
      { text: 'The bank needs a yes or no on the settlement change by 13:00, and nobody owns it.', ids: ['EM-77'] },
      { text: 'Meera has waited two days for staging access. That puts tomorrow’s crash fix at risk.', ids: ['CHK-412', 'CHK-390'] },
    ],
  };
})();
