(function () {
  'use strict';
  const page = document.body.dataset.page;
  const $ = (id) => document.getElementById(id);
  const LABELS = {
    soon: 'ยังไม่เปิดรับสมัคร (เปิด 1 มกราคม 2570)',
    open: 'กำลังเปิดรับสมัคร ถึง 31 มกราคม 2570',
    full: 'ทีมเต็มแล้ว',
    closed: 'ปิดรับสมัครแล้ว',
  };

  if (/^https:\/\//.test(CONFIG.DISCORD_URL)) {
    $('discord').querySelector('a').href = CONFIG.DISCORD_URL;
    $('discord').hidden = false;
  }

  /** เรียก Apps Script พร้อมจำกัดเวลารอ 30 วินาที */
  async function call(options) {
    if (!CONFIG.SCRIPT_URL) throw new Error('no-url');
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 30000);
    try {
      const res = await fetch(CONFIG.SCRIPT_URL, Object.assign({ signal: stop.signal }, options));
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function problem(error) {
    return error.message === 'no-url'
      ? 'ยังไม่ได้ใส่ลิงก์ SCRIPT_URL ในไฟล์ config.js'
      : 'เชื่อมต่อระบบรับสมัครไม่ได้ กรุณารีเฟรชหน้าหรือลองใหม่ภายหลัง';
  }

  /** แสดงข้อความในกล่อง (ใช้ textContent เพื่อกันการแทรกโค้ด) */
  function show(box, lines) {
    box.replaceChildren(...lines.map((line) => {
      const p = document.createElement('p');
      p.textContent = line;
      return p;
    }));
    box.hidden = false;
  }

  function showTeams(teams) {
    const body = $('table').querySelector('tbody');
    teams.forEach((team, i) => {
      const row = body.insertRow();
      [i + 1, team.name, team.school].forEach((value) => { row.insertCell().textContent = value; });
    });
    $('table').hidden = teams.length === 0;
  }

  function setupForm() {
    const form = $('form');
    // รหัสประจำใบสมัคร กันการบันทึกซ้ำเมื่อกดส่งอีกครั้ง
    const token = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
    $('message').hidden = true;
    form.hidden = false;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      data.token = token;
      $('errors').hidden = true;
      $('send').disabled = true;
      $('send').textContent = 'กำลังส่ง กรุณารอ...';
      try {
        // ส่งเป็นข้อความธรรมดา เพื่อให้ Apps Script รับได้
        const result = await call({ method: 'POST', body: JSON.stringify(data) });
        if (result.ok) {
          form.hidden = true;
          $('message').className = 'notice success';
          show($('message'), [
            'สมัครสำเร็จ',
            'ทีม ' + result.name + ' เลขที่ใบสมัคร #' + result.id,
            'กรุณาบันทึกภาพหน้าจอนี้ไว้ ทีมจะแสดงในรายชื่อหลังทีมงานตรวจสอบแล้ว',
            'ประชุมนัดหมายทาง Discord วันที่ 2 กุมภาพันธ์ 2570',
          ]);
          window.scrollTo(0, 0);
          return;
        }
        show($('errors'), result.errors);
      } catch (error) {
        show($('errors'), [problem(error)]);
      }
      $('send').disabled = false;
      $('send').textContent = 'ส่งใบสมัคร';
    });
  }

  call().then((info) => {
    if (!info.ok) throw new Error('bad-response');
    $('testbar').hidden = !info.test;
    if (page === 'home') {
      $('status').textContent = LABELS[info.status];
      $('count').textContent = 'สมัครแล้ว ' + info.teams.length + ' ทีม จาก ' + info.max + ' ทีม (รับตามลำดับการสมัคร)';
    } else if (page === 'teams') {
      $('summary').textContent = 'สมัครแล้ว ' + info.teams.length + ' ทีม จาก ' + info.max + ' ทีม';
      showTeams(info.teams);
    } else if (info.status === 'open') {
      setupForm();
    } else {
      show($('message'), [LABELS[info.status], 'ช่วงรับสมัคร 1 – 31 มกราคม 2570 จำนวน ' + info.max + ' ทีม']);
    }
  }).catch((error) => {
    if (page === 'register') show($('message'), [problem(error)]);
    if (page === 'teams') $('summary').textContent = problem(error);
  });
})();