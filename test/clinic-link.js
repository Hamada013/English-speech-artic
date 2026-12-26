'use strict';
/* The English test and the clinic's case files (2026-12-26), the same way as the Arabic test
   (repo articulation, test/assets/clinic-link.js): every test goes to the clinic board under the child's case, as
   form 'english-articulation-test' (group «الكلام»). The board is in Arabic, so the sections are in Arabic.
   - The board's «تقييم جديد» opens this test with ?case=<id>: that child opens (or is made here from the case, never in
     the clinic), with the date of birth filled in.
   - Sending is automatic a few seconds after each saved answer, once the clinic account is signed in on this device.
     A child not linked yet is matched by name (the clinic's own rule); then it stays linked (child.cloudId).
   - Each test has one id in the clinic, so sending again replaces it and nothing doubles.
   - A test that cannot be sent waits on this device under «غير مرتبطة» on the board (same site, same storage key).
   Needs speech-cloud.js (identical copy of the speech website's forms/speech-cloud.js) and window.SpeechSoundTest. */
(() => {
  const FORM = 'english-articulation-test', TITLE = 'اختبار النطق بالإنجليزية', UNLINKED = 'speech-forms-unlinked';
  const Test = window.SpeechSoundTest, Children = window.ArticulationChildren, T = window.ArticulationTherapy;
  const cloud = () => window.SpeechCloud;
  const OFF = location.protocol === 'file:' || new URLSearchParams(location.search).has('demo');
  const get = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
  const docId = test => `${FORM}-${test.id}`;
  const PLACE = { initial: 'أول الكلمة', medial: 'وسط الكلمة', final: 'آخر الكلمة' };
  const PATTERN = { fronting: 'تقديم الأصوات الخلفية', palatal: 'تقديم الأصوات الغارية', backing: 'إرجاع الأصوات الأمامية', stopping: 'الوقف (تحويل الاحتكاكي إلى انفجاري)', gliding: 'تحويل l وr إلى صوت انزلاقي', thfronting: 'إبدال th بصوت f أو v',
    deaffrication: 'تحويل الصوت المركّب إلى احتكاكي', affrication: 'تحويل الاحتكاكي إلى مركّب', voicing: 'الجهر', devoicing: 'الهمس', clusters: 'اختصار الصوتين المتتاليين', initial: 'حذف الصوت من أول الكلمة', final: 'حذف الصوت من آخر الكلمة' };

  /* ---- One test as the board's sections ---- */
  function sections(test) {
    const line = s => `${Math.round(s.right / s.scored * 100)}% صحيح · ${s.right} من ${s.scored}`;
    const name = { all: 'كل الأصوات', first: PLACE.initial, middle: PLACE.medial, last: PLACE.final, blends: 'صوتان متتاليان' };
    const results = Object.entries(Test.counts(test)).filter(([, s]) => s.scored).map(([key, s]) => ({ label: name[key], value: line(s) }));
    const kinds = {}; for (const entry of Object.values(test.items)) if (['substitution', 'omission', 'distortion'].includes(entry.status)) kinds[entry.status] = (kinds[entry.status] || 0) + 1;
    const errors = [['substitution', 'إبدال'], ['omission', 'حذف'], ['distortion', 'تشويه']].filter(([k]) => kinds[k]).map(([k, label]) => ({ label, value: String(kinds[k]) }));
    const hand = Test.handover(test), wrong = value => value && value !== 'ok';
    const sounds = hand.sounds.map(s => ({ letter: s.letter, blend: T.BLENDS.includes(s.letter), places: Object.keys(PLACE).filter(k => wrong(s[k])), s })).filter(s => s.places.length);
    const label = s => s.blend ? T.NAMES[s.letter] : `${T.display(s.letter)} /${T.IPA[s.letter]}/`;
    const kind = value => value === 'omitted' ? 'حذف' : value === 'distorted' ? 'تشويه' : `إبدال (${T.display(value)})`;
    const where = places => places.length === 3 ? 'كل مواضع الكلمة' : `${places.map(p => PLACE[p].split(' ')[0]).join(' و')} الكلمة`;
    /* Goals: sounds expected by the child's age first (Crowe & McLeod, 2020), then those with more errors; at most 4. */
    const months = Test.ageOf(test), late = s => months != null && months >= Test.AGE[s.letter] * 12 ? 1 : 0;
    const goals = sounds.slice().sort((a, b) => late(b) - late(a) || b.places.length - a.places.length).slice(0, 4)
      .map((s, i) => ({ label: `هدف ${i + 1}`, value: s.blend ? `ينطق ${label(s)} صحيحاً في أول الكلمة الإنجليزية.` : `ينطق الصوت الإنجليزي ${label(s)} صحيحاً في ${where(s.places)}.` }));
    const patterns = T.patternsOf(hand.sounds).map(p => ({ label: PATTERN[p.id] || p.name, value: `${p.count} · ${p.examples.map(e => { const [target, said] = e.split(' → '); return said === '∅' ? `حذف ${target}` : `${target} نُطق ${said}`; }).join('، ')}` }));
    const said = Object.values(test.sentences || {}).filter(s => s.done), done = Object.keys(test.items).length;
    const info = [['الفاحص', test.examiner], ['اللهجة المرجعية', 'الإنجليزية الأمريكية العامة'], ['البنود المسجلة', `${done} من ${Test.items.length}`], ['الجمل', said.length ? `${said.filter(s => !s.errors.length).length} من ${said.length} دون خطأ في الأصوات المستهدفة` : '']]
      .filter(r => r[1]).map(([l, value]) => ({ label: l, value: String(value) }));
    return [
      { title: 'النتائج', items: results },
      { title: 'الأخطاء', items: errors },
      { title: 'الأصوات التي فيها أخطاء', items: sounds.map(s => ({ label: label(s), value: s.places.map(p => `${PLACE[p]}: ${kind(s.s[p])}`).join(' · ') })) },
      { title: 'الأنماط الفونولوجية', items: patterns },
      { title: 'الأهداف المقترحة', items: goals },
      { title: 'معلومات الفحص', items: info }
    ].filter(s => s.items.length);
  }
  function details(child, test) {
    return { form: FORM, title: TITLE, date: test.date, examiner: test.examiner || '', sections: sections(test), assessmentId: docId(test),
      child: { ...(child.cloudId ? { id: child.cloudId } : {}), name: child.name, ...(test.birth ? { birth: test.birth } : {}) } };
  }

  /* ---- Sending ---- */
  const note = (text, stay) => { if (text) Test.toast(text, stay); };
  const keep = d => { const list = get(UNLINKED, []).filter(x => x.id !== d.assessmentId); list.push({ id: d.assessmentId, kept: new Date().toISOString(), details: d }); put(UNLINKED, list); };
  const drop = id => put(UNLINKED, get(UNLINKED, []).filter(x => x.id !== id));
  const remember = (childId, cloudId) => { const child = Children.list().find(c => c.id === childId); if (child && child.cloudId !== cloudId) Children.update(childId, { cloudId }); };
  let last = null, sending = false, again = false, told = false;
  async function send() {
    const test = last, child = test && Children.list().find(c => c.id === test.child);
    if (OFF || !cloud() || !child || !Test.counts(test).all.scored) return;
    if (sending) { again = true; return; }
    sending = true;
    const d = details(child, test);
    try {
      if (!(await cloud().user().catch(() => null))) { keep(d); return; }
      const done = await cloud().saveAssessment(d);
      drop(d.assessmentId); remember(child.id, done.child.id);
    } catch (error) {
      keep(d);
      if (error?.code === 'no-child' && !told) { told = true; note('No case with this name in the clinic. The test stays on this device, under unlinked tests on the clinic board.', 5000); }
    } finally { sending = false; if (again) { again = false; send(); } }
  }
  let timer = 0;
  addEventListener('english-test-saved', event => { last = event.detail; clearTimeout(timer); timer = setTimeout(() => { timer = 0; send(); }, 4000); });
  addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); timer = 0; send(); } });

  /* ---- ?case=<id> from the clinic board: open (or make here) that child, ready for a new test ---- */
  function fromBoard() {
    const params = new URLSearchParams(location.search), id = params.get('case');
    if (!id || OFF || !cloud()) return;
    params.delete('case'); history.replaceState(history.state, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
    const linked = Children.list().find(c => c.cloudId === id);
    if (linked) { Children.choose(linked.id); Test.start(); }
    let once = false;
    cloud().onUser(async user => {
      if (once) return; once = true;
      if (!user) { if (!linked) note('Sign in with the clinic account on the clinic board, then open the test from the case again.', 6000); return; }
      try {
        const k = (await cloud().children()).find(x => x.id === id);
        if (!k) { note('This case is not in the clinic.'); return; }
        if (!linked) {
          const norm = cloud().normalizeName, same = Children.list().find(c => norm(c.name) === norm(k.name));
          const own = same || Children.add(k.name);
          Children.choose(own.id); remember(own.id, id);
          const kind = /^(f|girl|أنث|بنت)/i.test(k.gender || '') ? 'girl' : /^(m|boy|ذكر|ولد)/i.test(k.gender || '') ? 'boy' : ''; if (kind) Children.update(own.id, { character: kind });
        }
        Test.start(k.birth);
      } catch (error) { note(cloud().explain?.(error) || 'Could not open the case.'); }
    });
  }
  window.ArticulationClinic = Object.assign(window.ArticulationClinic || {}, { send, sections, details });
  addEventListener('load', fromBoard);
})();
