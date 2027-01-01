// In-app bootcamp guide content (Thai). Rendered by app.js inside #guideDialog.
// Each lesson: { id, title, html, actions?: [{ label, action, primary? }] }
window.LRASTRAGING_GUIDE = {
  lessons: [
    {
      id: 'intro',
      title: 'LASTRAGING คืออะไร',
      html: `
        <div class="guide-hero">
          <p><strong>LASTRAGING</strong> คือ “สมุดกฎกลาง” สำหรับ agent ทุกตัว (Claude Code, Codex, Cursor, Freebuff, Antigravity, OpenCode และอื่น ๆ)</p>
          <p class="guide-hero-sub">กฎทุกข้อเก็บที่เดียวใน <code>rules/*.md</code> — agent ทุกตัวอ่านกฎชุดเดียวกันผ่าน MCP หรือ command line</p>
        </div>
        <h4>สิ่งที่ทำได้ในแอปนี้</h4>
        <ul class="guide-feature-grid">
          <li><span class="gf-ico">📚</span><span><strong>จัดการกฎ</strong><small>ดู ค้นหา เพิ่ม แก้ ลบ นำเข้า Markdown และเก็บเอกสารอ้างอิง</small></span></li>
          <li><span class="gf-ico">🔑</span><span><strong>ตั้งค่าโมเดล (worker)</strong><small>วาง API key — ระบบดึงโมเดลและตรวจคีย์ก่อนบันทึก</small></span></li>
          <li><span class="gf-ico">🗂️</span><span><strong>คลังดิบ</strong><small>เก็บงานที่ agent ทำไว้ดูย้อนหลัง — ในเครื่องหรือ Google Drive</small></span></li>
          <li><span class="gf-ico">💡</span><span><strong>บทเรียน</strong><small>ให้ worker คัดกรองงานดิบเป็นการ์ดความรู้ แล้วอนุมัติเป็นกฎ</small></span></li>
          <li><span class="gf-ico">🛟</span><span><strong>ประวัติ &amp; สำรองข้อมูล</strong><small>ย้อนกลับกฎที่แก้หรือลบ และสำรองทั้งชุดอัตโนมัติ</small></span></li>
        </ul>
        <h4>คู่มือนี้เรียนอะไรบ้าง <span class="guide-count">12 บท · 20–30 นาที</span></h4>
        <ol class="guide-chapters">
          <li><button type="button" data-goto="intro"><span class="gc-num">1</span><span class="gc-title">LASTRAGING คืออะไร</span></button></li>
          <li><button type="button" data-goto="install"><span class="gc-num">2</span><span class="gc-title">ติดตั้งแบบสแตติก</span></button></li>
          <li><button type="button" data-goto="pin"><span class="gc-num">3</span><span class="gc-title">ตั้งรหัสตู้เซฟ PIN 6 หลัก</span></button></li>
          <li><button type="button" data-goto="rules"><span class="gc-num">4</span><span class="gc-title">รู้จักกฎและหน้าจอหลัก</span></button></li>
          <li><button type="button" data-goto="refs-backup"><span class="gc-num">5</span><span class="gc-title">เอกสารอ้างอิง ประวัติ และสำรองข้อมูล</span></button></li>
          <li><button type="button" data-goto="model"><span class="gc-num">6</span><span class="gc-title">ตั้งค่าโมเดล (worker)</span></button></li>
          <li><button type="button" data-goto="gdrive"><span class="gc-num">7</span><span class="gc-title">Google Drive แบบทีละขั้น</span></button></li>
          <li><button type="button" data-goto="raw"><span class="gc-num">8</span><span class="gc-title">คลังดิบ</span></button></li>
          <li><button type="button" data-goto="lessons"><span class="gc-num">9</span><span class="gc-title">บทเรียน — คัดกรองงานดิบ</span></button></li>
          <li><button type="button" data-goto="pwa"><span class="gc-num">10</span><span class="gc-title">ติดตั้งเป็นแอป (PWA)</span></button></li>
          <li><button type="button" data-goto="mcp"><span class="gc-num">11</span><span class="gc-title">เชื่อม agent ผ่าน MCP</span></button></li>
          <li><button type="button" data-goto="faq"><span class="gc-num">12</span><span class="gc-title">แก้ปัญหาและความปลอดภัย</span></button></li>
        </ol>
        <h4>วิธีเรียน</h4>
        <ul class="guide-check-list">
          <li>อ่านทีละบท ทำตามขั้นตอน แล้วกด <strong>“ถัดไป”</strong> — ระบบทำเครื่องหมายว่าเรียนแล้ว</li>
          <li>ปุ่ม <strong>“ลองทำจริง”</strong> ในบางบทเปิดหน้าต่างจริงของแอปให้ทำตามทันที</li>
          <li>กลับมาดูบทไหนก็ได้จากเมนูด้านซ้าย หรือปุ่ม <strong>“คู่มือ”</strong> บนแถบบน</li>
          <li>ความคืบหน้าเก็บไว้ในเบราว์เซอร์เครื่องนี้เท่านั้น</li>
        </ul>
        <div class="guide-tip">พร้อมใช้ทันที: <strong>Node.js 18 ขึ้นไป</strong> + เบราว์เซอร์รุ่นใหม่ — ไม่ต้องติดตั้ง dependency เพิ่ม ไม่มีขั้นตอน build</div>
      `,
    },
    {
      id: 'install',
      title: 'ติดตั้งแบบสแตติก (เริ่มจากศูนย์)',
      html: `
        <p>LASTRAGING เป็นเว็บแอปแบบ <strong>สแตติก</strong>: หน้าเว็บเป็นไฟล์ HTML, CSS และ JavaScript ธรรมดาในโฟลเดอร์ <code>web/public/</code> ไม่มี build step ไม่ต้องรัน <code>npm install</code> ส่วนเซิร์ฟเวอร์เป็นไฟล์เดียว <code>web/server.mjs</code> ทำหน้าที่ส่งหน้าเว็บและบันทึกข้อมูลลงดิสก์</p>
        <h4>ขั้นที่ 1: ตรวจ Node.js</h4>
        <pre><code>node -v</code></pre>
        <p>ต้องได้ <code>v18</code> หรือสูงกว่า ถ้ายังไม่มี ให้ติดตั้งจาก <a href="https://nodejs.org" target="_blank" rel="noreferrer">nodejs.org</a> (บนมือถือ Termux: <code>pkg install nodejs</code>)</p>
        <h4>ขั้นที่ 2: เอาโปรเจกต์มาไว้ในเครื่อง</h4>
        <pre><code>git clone &lt;URL ของ repo&gt; LASTRAGING
cd LASTRAGING</code></pre>
        <p>หรือคัดลอกทั้งโฟลเดอร์มาก็ได้ ถ้ามี repo อยู่แล้วให้ดึงเวอร์ชันล่าสุดด้วย <code>git pull</code></p>
        <h4>ขั้นที่ 3: เริ่มเซิร์ฟเวอร์</h4>
        <pre><code>node web/server.mjs</code></pre>
        <p>ถ้าสำเร็จจะเห็นบรรทัด <code>LASTRAGING UI: http://localhost:3000</code> — เปิดเบราว์เซอร์แล้วไปที่ <code>http://localhost:3000</code></p>
        <div class="guide-tip">ไม่ต้องรัน <code>npm install</code> และไม่ต้อง build — ไฟล์หน้าเว็บถูกส่งตรงจาก <code>web/public/</code></div>
        <h4>ขั้นที่ 4: ปิดและเปิดใหม่</h4>
        <p>กด <code>Ctrl + C</code> ในหน้าต่างที่รันเซิร์ฟเวอร์เพื่อหยุด ครั้งถัดไปรัน <code>node web/server.mjs</code> อีกครั้งได้เลย</p>
        <h4>ปรับพอร์ตหรือที่เก็บข้อมูล (ไม่บังคับ)</h4>
        <pre><code>PORT=3001 node web/server.mjs
HOST=127.0.0.1 node web/server.mjs</code></pre>
        <ul>
          <li><code>PORT</code> — พอร์ตของหน้าเว็บ (ค่าเริ่มต้น <code>3000</code>)</li>
          <li><code>HOST</code> — ใช้ <code>127.0.0.1</code> ถ้าต้องการให้เข้าได้เฉพาะเครื่องนี้</li>
          <li>ไฟล์ตั้งค่าในเครื่องจะอยู่ในโฟลเดอร์ <code>config/</code> (สร้างให้เองเมื่อใช้งานครั้งแรก และไม่อยู่ใน git)</li>
        </ul>
        <h4>ตรวจว่าเซิร์ฟเวอร์ทำงาน</h4>
        <p>เปิด <code>http://localhost:3000/api/health</code> ควรเห็น <code>{"ok":true}</code></p>
        <div class="guide-warn">ถ้าจะติดตั้งเป็นแอปบนมือถือ (บทที่ 10) ต้องเปิดผ่าน <strong>https</strong> หรือ <code>localhost</code> เท่านั้น — การเปิดผ่าน <code>http://&lt;ไอพี&gt;:3000</code> ใช้ดูในเบราว์เซอร์ได้ แต่จะติดตั้งเป็นแอปไม่ได้</div>
        <h4>อัปเดตโค้ดภายหลัง</h4>
        <pre><code>git pull
node web/server.mjs</code></pre>
      `,
    },
    {
      id: 'pin',
      title: 'ตั้งรหัสตู้เซฟ PIN 6 หลัก',
      html: `
        <p>ครั้งแรกที่เปิดหน้าเว็บ คุณจะเจอตู้เซฟนิรภัยสำหรับตั้งรหัสก่อนเข้าใช้งาน</p>
        <ol class="guide-steps">
          <li>พิมพ์รหัสตัวเลข <strong>6 หลัก</strong> ที่ต้องการ (ไม่บอกใคร) — ระบบจะเก็บรหัสที่ใส่ครั้งแรกไว้ก่อน</li>
          <li>พิมพ์รหัสเดิมอีกครั้งเพื่อยืนยัน — ถ้าไม่ตรงกัน ระบบจะเริ่มตั้งใหม่</li>
          <li>สำเร็จแล้วจะเข้าสู่หน้าแอปได้ทันที</li>
        </ol>
        <h4>ครั้งต่อไป</h4>
        <ul>
          <li>ใส่ตัวเลข 6 ตัวครบแล้วระบบจะเข้าแอปให้อัตโนมัติ ไม่ต้องกดยืนยัน</li>
          <li>ไฟ 6 ดวงด้านบนจะติดตามจำนวนตัวเลขที่กด และกด <code>⌫</code> เพื่อลบ</li>
          <li>ใส่ผิดติดกัน <strong>5 ครั้ง</strong> ต้องรอ <strong>30 วินาที</strong> แล้วค่อยลองใหม่</li>
          <li>ใช้แป้นพิมพ์ตัวเลขบนคอมพิวเตอร์ก็ได้</li>
        </ul>
        <h4>รหัสถูกเก็บที่ไหน</h4>
        <ul>
          <li>เก็บเป็นค่าแฮช (ไม่ใช่รหัสจริง) ในไฟล์ <code>config/pin.json</code> สิทธิ์ <code>0600</code> และไม่อยู่ใน git</li>
          <li>หลังปลดล็อก เบราว์เซอร์จะได้คุกกี้ชั่วคราว 7 วันเพื่อเรียก API ของแอป</li>
          <li>เซสชันเก็บในหน่วยความจำเซิร์ฟเวอร์ — ถ้ารีสตาร์ตเซิร์ฟเวอร์ ต้องใส่รหัสใหม่</li>
          <li>ถ้าไม่ได้ปลดล็อก เรียก API ไม่ได้ (ได้ข้อความ “ต้องใส่รหัสก่อนใช้งาน”)</li>
        </ul>
        <h4>ลืมรหัสทำอย่างไร</h4>
        <ol class="guide-steps">
          <li>หยุดเซิร์ฟเวอร์ (<code>Ctrl + C</code>)</li>
          <li>ลบไฟล์ <code>config/pin.json</code></li>
          <li>รัน <code>node web/server.mjs</code> ใหม่ แล้วเปิดหน้าเว็บเพื่อตั้งรหัสใหม่</li>
        </ol>
        <div class="guide-warn">รหัส PIN เป็นประตูหน้าเว็บ ไม่ได้เข้ารหัสไฟล์ในดิสก์ — อย่าเปิดเซิร์ฟเวอร์สู่สาธารณะโดยไม่มีมาตรการอื่น เช่น ใช้ผ่าน Tailscale (บทที่ 10) และตั้ง <code>MCP_TOKEN</code> ถ้าใช้ MCP HTTP</div>
      `,
    },
    {
      id: 'rules',
      title: 'รู้จักกฎและหน้าจอหลัก',
      html: `
        <p>หน้าแรกคือคลังกฎทั้งหมด กฎแต่ละข้อคือไฟล์ <code>rules/&lt;id&gt;.md</code> หนึ่งไฟล์</p>
        <h4>หน้าจอหลัก</h4>
        <ul>
          <li><strong>ช่องค้นหา</strong> — พิมพ์คำ เช่น ภาษา, commit, ดีไซน์ ระบบค้นทั้งเนื้อหากฎ</li>
          <li><strong>การ์ดสถิติ</strong> — จำนวนกฎ จำนวนหมวด (tags) และวันที่อัปเดตล่าสุด</li>
          <li><strong>ปุ่ม tags</strong> — กรองกฎตามหมวด กดซ้ำเพื่อยกเลิกการกรอง</li>
          <li><strong>การ์ดกฎ</strong> — แสดง tags, priority (<code>P20</code>), สรุป, วันที่ และจำนวนเอกสารอ้างอิง กดเพื่อเปิดอ่าน</li>
        </ul>
        <h4>อ่านและแก้กฎ</h4>
        <ol class="guide-steps">
          <li>กดการ์ดกฎเพื่อเปิด</li>
          <li>กด <strong>แก้ไข</strong> แล้วแก้ข้อความในช่องแก้ไข (กด <code>Ctrl + S</code> เพื่อบันทึกได้)</li>
          <li>กด <strong>บันทึก</strong> — ระบบอัปเดต <code>rules/index.md</code> ให้เอง</li>
          <li>กด <strong>ยกเลิก</strong> เพื่อทิ้งการแก้ไข หรือ <strong>ลบ</strong> เพื่อลบกฎ (ยังกู้คืนได้จากปุ่ม “ประวัติ”)</li>
        </ol>
        <h4>เพิ่มกฎใหม่</h4>
        <ol class="guide-steps">
          <li>กดปุ่ม <strong>+ เพิ่มกฎ</strong> บนแถบบน</li>
          <li>กรอกชื่อไฟล์ (a-z, 0-9, <code>-</code>, <code>_</code>), หัวข้อ, priority (1–100 ยิ่งสูงยิ่งสำคัญ) และ tags คั่นด้วย <code>,</code></li>
          <li>กด <strong>สร้าง</strong> — ระบบเปิดโหมดแก้ไขให้เขียนเนื้อหาต่อทันที</li>
          <li>เขียนกฎ (ใช้ <code>rules/_template.md</code> เป็นแบบ) แล้วกด <strong>บันทึก</strong></li>
        </ol>
        <h4>นำเข้ากฎจากไฟล์หรือข้อความ</h4>
        <ol class="guide-steps">
          <li>กดปุ่ม <strong>นำเข้ากฎ</strong></li>
          <li>เลือกไฟล์ <code>.md</code> / <code>.txt</code> หรือวางข้อความที่คัดลอกมา</li>
          <li>เลือกวิธีแยก: อัตโนมัติ (ตามหัวข้อ <code>#</code> / <code>##</code>), แยกตาม <code>##</code>, แยกตาม <code>#</code> หรือทั้งเอกสารเป็นกฎเดียว</li>
          <li>กรอกชื่อไฟล์ (ถ้าเป็นกฎเดียว), priority, tags แล้วกด <strong>นำเข้า</strong></li>
        </ol>
        <h4>agent อ่านกฎอย่างไร</h4>
        <ul>
          <li>ผ่าน MCP: <code>search_rules</code> และ <code>read_rule</code> (บทที่ 11)</li>
          <li>ผ่าน command line: <code>node scripts/search.mjs "คำถามหรือหัวข้องาน"</code></li>
          <li>ไฟล์ <code>AGENTS.md</code> / <code>CLAUDE.md</code> บอก agent ให้ค้นกฎก่อนเริ่มงานทุกครั้ง</li>
        </ul>
        <div class="guide-tip">กฎคือแหล่งข้อมูลจริง — แก้ผ่านหน้านี้หรือแก้ไฟล์ <code>rules/*.md</code> เท่านั้น ระบบไม่สร้างหรือแก้กฎเองนอกจากคุณกดอนุมัติ</div>
      `,
      actions: [
        { label: '+ ลองเพิ่มกฎ', action: 'new', primary: true },
        { label: 'ลองนำเข้ากฎ', action: 'import' },
      ],
    },
    {
      id: 'refs-backup',
      title: 'เอกสารอ้างอิง ประวัติ และสำรองข้อมูล',
      html: `
        <h4>เอกสารอ้างอิงของกฎ</h4>
        <ol class="guide-steps">
          <li>เปิดกฎที่ต้องการ แล้วเลื่อนลงไปหัวข้อ <strong>เอกสารอ้างอิง</strong></li>
          <li>กด <strong>+ ข้อความ</strong> เพื่อพิมพ์/วางเนื้อหา หรือ <strong>อัปโหลดไฟล์</strong> (ไม่เกิน 2 MB ต่อไฟล์)</li>
          <li>ไฟล์จะเก็บในโฟลเดอร์ <code>rules/&lt;id&gt;/</code> ของกฎนั้น</li>
          <li>ไฟล์ข้อความแก้ไขได้ในหน้าเว็บ กดชื่อไฟล์เพื่อเปิดดู ส่วนไฟล์อื่นกดเปิดหรือดาวน์โหลดได้</li>
        </ol>
        <p>ในเนื้อหากฎ อ้างถึงไฟล์ด้วยชื่อไฟล์ เช่น <code>./REFERENCE.md</code></p>
        <h4>ประวัติและการย้อนกลับ</h4>
        <ul>
          <li>ทุกครั้งที่แก้/ลบกฎ หรือเพิ่ม/แก้/ลบเอกสารอ้างอิง ระบบจะสำรองของเดิมไว้ที่ <code>config/backups/</code> ก่อน</li>
          <li>กดปุ่ม <strong>ประวัติ</strong> บนแถบบน — บนหน้าบ้านเห็นทั้งหมด ในหน้ากฎเห็นเฉพาะกฎนั้น</li>
          <li>กด <strong>ย้อนกลับ</strong> เพื่อคืนกฎและโฟลเดอร์เอกสารอ้างอิงกลับไปที่ชุดนั้น (ข้อมูลปัจจุบันจะถูกสำรองไว้ก่อน)</li>
          <li>เก็บย้อนหลังสูงสุด 200 ชุดล่าสุด</li>
        </ul>
        <h4>สำรองข้อมูลอัตโนมัติ (ทั้งชุด)</h4>
        <p>กดปุ่ม <strong>สำรองข้อมูล</strong> บนแถบบน</p>
        <ol class="guide-steps">
          <li>ติ๊ก <strong>เปิดสำรองอัตโนมัติ</strong></li>
          <li>กรอก <strong>โฟลเดอร์ปลายทาง (พาธ)</strong> เช่น <code>~/LASTRAGING-backups</code> หรือบนมือถือ <code>/storage/emulated/0/LASTRAGING-backups</code> — ต้องอยู่นอกโฟลเดอร์โปรเจกต์ ถ้าเว้นว่างจะใช้ <code>~/LASTRAGING-backups</code></li>
          <li>เลือก <strong>ข้อมูลที่จะสำรอง</strong>: กฎ (<code>rules/</code>), บทเรียน (<code>config/lessons/</code>), คลังดิบในเครื่อง (<code>config/raw/</code>)</li>
          <li>ตั้ง <strong>สำรองซ้ำทุกกี่วัน</strong> (ค่าเริ่มต้น 5 วัน, ตั้งได้ 1–365 วัน)</li>
          <li>กด <strong>บันทึก</strong> — ถ้าเพิ่งเปิดหรือเปลี่ยนโฟลเดอร์ ระบบจะสำรองครั้งแรกให้ทันที</li>
        </ol>
        <p>เมื่อเปิดอยู่ ระบบสำรองให้สองจังหวะ:</p>
        <ul>
          <li><strong>ทุกครั้งที่มีข้อมูลใหม่</strong> — เช่น สร้าง/นำเข้ากฎ, เพิ่มเอกสารอ้างอิง, ได้การ์ดบทเรียนใหม่, อนุมัติเป็นกฎ, บันทึกงานใหม่ในคลังดิบในเครื่อง (รวมการเปลี่ยนแปลงใน 1.5 วินาทีเป็นชุดเดียว และข้ามถ้าข้อมูลไม่เปลี่ยน)</li>
          <li><strong>ตามกำหนด</strong> — เมื่อครบจำนวนวัน (ค่าเริ่มต้น 5 วัน) แม้ไม่มีข้อมูลใหม่ (ตรวจทุก 10 นาทีขณะเซิร์ฟเวอร์เปิดอยู่)</li>
        </ul>
        <ul>
          <li>กด <strong>สำรองเดี๋ยวนี้</strong> เพื่อสำรองทันทีด้วยค่าที่กรอกอยู่ (ใช้ได้แม้ปิดสวิตช์)</li>
          <li>แต่ละชุดเป็นโฟลเดอร์ <code>LASTRAGING-backup-YYYYMMDD-HHMMSS/</code> ข้างในมี <code>rules/</code>, <code>config/</code> และ <code>backup.json</code> — กู้คืนโดยคัดลอกกลับเข้าโฟลเดอร์โปรเจกต์</li>
          <li>เก็บย้อนหลังสูงสุด 30 ชุดต่อโฟลเดอร์</li>
          <li>ไม่สำรอง <code>config/model.json</code>, <code>config/pin.json</code>, <code>config/storage.json</code> เพราะมีคีย์และรหัส</li>
          <li>ถ้าเก็บบทเรียน/คลังดิบไว้บน Google Drive ระบบจะข้ามคลังดิบในเครื่องให้เอง</li>
        </ul>
        <div class="guide-tip">ตั้งค่าอยู่ที่ <code>config/auto-backup.json</code> (ไม่อยู่ใน git) — ถ้าโฟลเดอร์ปลายทางอยู่ในโฟลเดอร์โปรเจกต์ ระบบจะไม่ยอมบันทึกและบอกให้เลือกพาธนอกโปรเจกต์</div>
      `,
      actions: [{ label: 'เปิดหน้าต่างสำรองข้อมูล', action: 'backup', primary: true }],
    },
    {
      id: 'model',
      title: 'ตั้งค่าโมเดล: เทมเพลต → คีย์ → ตรวจคีย์ → บันทึก',
      html: `
        <p>การตั้งค่าโมเดลใช้สำหรับ <strong>worker</strong> (<code>delegate_task</code>) และการคัดกรองคลังดิบเป็นบทเรียน ทำครั้งเดียวแล้วใช้ได้ทุก agent บนเครื่องนี้</p>
        <h4>ขั้นตอน (ใช้เวลา 2–3 นาที)</h4>
        <ol class="guide-steps">
          <li>กดปุ่ม <strong>ตั้งค่าโมเดล</strong> บนแถบบน</li>
          <li><strong>เลือกเทมเพลตผู้ให้บริการ</strong> — OpenAI, Anthropic (Claude), Google Gemini, OpenRouter, Ollama (ในเครื่อง) หรือกำหนดเอง ระบบใส่ URL ของ API ให้อัตโนมัติ</li>
          <li>กดลิงก์ <strong>“ไปขอ API key ที่ …”</strong> ที่แสดงใต้ช่องคีย์ ระบบจะเปิดเว็บผู้ให้บริการในแท็บใหม่ → สมัคร/เข้าสู่ระบบ → สร้างคีย์ → คัดลอกคีย์</li>
          <li>กลับมาวางคีย์ในช่อง <strong>API key</strong> — ระบบจะ <strong>ดึงรายการโมเดลให้อัตโนมัติ</strong> และตรวจคีย์ให้พร้อมกัน</li>
          <li>กดปุ่ม <strong>ตรวจคีย์ก่อนบันทึก</strong> อีกครั้งได้ทุกเมื่อ — ต้องขึ้นข้อความ <strong>“คีย์ใช้ได้ — พบ N โมเดล”</strong> ถ้าขึ้น “ตรวจคีย์ไม่ผ่าน” จะบันทึกไม่ได้</li>
          <li>เลือก <strong>โมเดล</strong> ที่ต้องการจากรายการ (เช่น <code>gpt-4o-mini</code>, <code>claude-3-5-haiku-latest</code>, <code>gemini-2.0-flash</code>)</li>
          <li>กด <strong>ทดสอบ</strong> เพื่อเรียกโมเดลจริงหนึ่งครั้ง — ต้องขึ้น “ทดสอบผ่าน … OK”</li>
          <li>กด <strong>บันทึก</strong> — เสร็จแล้วใช้ worker ได้ทันที</li>
        </ol>
        <h4>ลิงก์ขอคีย์ของผู้ให้บริการ</h4>
        <ul>
          <li>OpenAI — <a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">platform.openai.com/api-keys</a></li>
          <li>Anthropic (Claude) — <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">console.anthropic.com/settings/keys</a></li>
          <li>Google Gemini — <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer">aistudio.google.com/app/apikey</a></li>
          <li>OpenRouter — <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">openrouter.ai/keys</a></li>
          <li>Ollama (ในเครื่อง) — <a href="https://ollama.com/download" target="_blank" rel="noreferrer">ollama.com/download</a> (ไม่ต้องใช้คีย์)</li>
        </ul>
        <h4>ความปลอดภัยของคีย์</h4>
        <ul>
          <li>คีย์เก็บฝั่งเซิร์ฟเวอร์ที่ <code>config/model.json</code> (สิทธิ์ <code>0600</code>, ไม่อยู่ใน git) และไม่ส่งกลับมาที่หน้าเว็บ</li>
          <li>หน้าเว็บแสดงแค่บางส่วนของคีย์ เช่น <code>sk-…abcd</code></li>
          <li>ถ้าเคยบันทึกคีย์แล้ว เว้นช่อง API key ว่าง = ใช้คีย์เดิม (เมื่อผู้ให้บริการและ URL เดิม)</li>
          <li>เปลี่ยนผู้ให้บริการหรือ URL ต้องวางคีย์ของอันใหม่</li>
        </ul>
        <h4>ถ้าตรวจคีย์ไม่ผ่าน</h4>
        <ul>
          <li>คัดลอกคีย์ไม่ครบหรือมีช่องว่าง — วางใหม่ทั้งคีย์</li>
          <li>คีย์หมดอายุ/ถูกลบ — สร้างคีย์ใหม่ที่เว็บผู้ให้บริการ</li>
          <li>บัญชียังไม่เปิดใช้จ่ายเงิน/ไม่มีเครดิต — เติมเครดิตหรือเลือกโมเดลที่ใช้ได้กับบัญชี</li>
          <li>Google Gemini — ต้องสร้างคีย์จากโปรเจกต์ที่เปิด Generative Language API และคีย์ต้องไม่มีข้อจำกัดที่บล็อก</li>
          <li>Ollama — ต้องรัน Ollama ไว้ในเครื่องก่อน (<code>ollama serve</code>) และ URL ต้องเปิดได้จากเครื่องที่รัน LASTRAGING</li>
        </ul>
        <div class="guide-tip">ปุ่ม “ตรวจคีย์ก่อนบันทึก” จะเรียกดูรายการโมเดลของผู้ให้บริการด้วยคีย์นั้น — ถ้าคีย์ใช้ไม่ได้ ระบบจะไม่ยอมบันทึกให้</div>
      `,
      actions: [{ label: 'เปิดตั้งค่าโมเดล', action: 'model', primary: true }],
    },
    {
      id: 'gdrive',
      title: 'Google Drive แบบทีละขั้น (สำหรับมือใหม่)',
      html: `
        <p>หัวข้อนี้พาเก็บ <strong>คลังดิบ</strong> (บันทึกงานที่ agent ทำ) ลง Google Drive แทนการเก็บในเครื่อง เหมาะเมื่อใช้หลายอุปกรณ์หรือไม่อยากให้ข้อมูลกินพื้นที่เครื่อง</p>
        <div class="guide-tip">ทำตามทีละขั้น ใช้เวลาประมาณ 10 นาที สิ่งที่ต้องมี: บัญชี Google, เบราว์เซอร์, และไฟล์คีย์ที่ดาวน์โหลดได้</div>
        <h4>ขั้นที่ 1: สร้างโฟลเดอร์ใน Google Drive</h4>
        <ol class="guide-steps">
          <li>เปิด <a href="https://drive.google.com" target="_blank" rel="noreferrer">drive.google.com</a> แล้วเข้าสู่ระบบ</li>
          <li>กด <strong>New</strong> → <strong>Folder</strong> (หรือสร้างโฟลเดอร์) ตั้งชื่อ เช่น <code>LASTRAGING-raw</code></li>
          <li>ดับเบิลคลิกเปิดโฟลเดอร์ แล้วคัดลอก URL จากช่องที่อยู่ ตัวอย่าง <code>https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUv</code></li>
          <li><strong>Folder ID</strong> คือส่วนหลัง <code>/folders/</code> (ในตัวอย่างคือ <code>1AbCdEfGhIjKlMnOpQrStUv</code>) — เก็บ URL ไว้ทั้งเส้นก็ได้ ระบบอ่าน ID ให้เอง</li>
        </ol>
        <h4>ขั้นที่ 2: สร้างโปรเจกต์ใน Google Cloud</h4>
        <ol class="guide-steps">
          <li>เปิด <a href="https://console.cloud.google.com/" target="_blank" rel="noreferrer">console.cloud.google.com</a> เข้าสู่ระบบด้วยบัญชี Google เดียวกัน แล้วยอมรับเงื่อนไข</li>
          <li>ที่แถบด้านบน กดตัวเลือกโปรเจกต์ → <strong>New Project</strong></li>
          <li>ตั้งชื่อ เช่น <code>lastraging</code> แล้วกด <strong>Create</strong> รอประมาณ 10–30 วินาที</li>
          <li>ตรวจว่ามุมซ้ายบนเลือกโปรเจกต์ <code>lastraging</code> ที่สร้างไว้</li>
        </ol>
        <h4>ขั้นที่ 3: เปิดใช้งาน Google Drive API</h4>
        <ol class="guide-steps">
          <li>เมนู <strong>☰</strong> → <strong>APIs &amp; Services</strong> → <strong>Library</strong></li>
          <li>ค้นหา <code>Google Drive API</code> แล้วคลิกที่ผลลัพธ์</li>
          <li>กดปุ่ม <strong>Enable</strong> (ถ้าเห็น “Manage” แปลว่าเปิดอยู่แล้ว)</li>
        </ol>
        <h4>ขั้นที่ 4: สร้าง Service Account</h4>
        <ol class="guide-steps">
          <li>ไปที่ <strong>APIs &amp; Services</strong> → <strong>Credentials</strong></li>
          <li>กด <strong>+ Create Credentials</strong> → <strong>Service account</strong></li>
          <li>กรอก Service account name เช่น <code>lastraging-raw</code> แล้วกด <strong>Create and continue</strong></li>
          <li>ข้ามช่อง Role (ไม่ต้องเลือก) กด <strong>Continue</strong> แล้วกด <strong>Done</strong></li>
        </ol>
        <h4>ขั้นที่ 5: สร้างคีย์ JSON และคัดลอกอีเมล</h4>
        <ol class="guide-steps">
          <li>ในหน้า <strong>Credentials</strong> คลิกชื่อ service account ที่เพิ่งสร้าง</li>
          <li>ไปแท็บ <strong>Keys</strong> → <strong>Add key</strong> → <strong>Create new key</strong> → เลือก <strong>JSON</strong> → <strong>Create</strong></li>
          <li>ไฟล์ <code>.json</code> จะถูกดาวน์โหลด — เก็บเป็นความลับ ห้ามส่งให้คนอื่น</li>
          <li>เปิดไฟล์ด้วยโน้ต/ตัวแก้ข้อความ จะเห็น <code>"client_email": "lastraging-raw@....iam.gserviceaccount.com"</code> — คัดลอกอีเมลนี้ไว้</li>
        </ol>
        <h4>ขั้นที่ 6: แชร์โฟลเดอร์ Drive ให้ service account</h4>
        <ol class="guide-steps">
          <li>กลับไปที่ Google Drive เปิดโฟลเดอร์ <code>LASTRAGING-raw</code></li>
          <li>คลิกขวาโฟลเดอร์ → <strong>Share</strong> → <strong>Share</strong> (หรือปุ่ม Share มุมขวาบน)</li>
          <li>วาง <code>client_email</code> ของ service account ในช่อง Add people</li>
          <li>เปลี่ยนสิทธิ์เป็น <strong>Editor</strong> (จำเป็น — Viewer เขียนไฟล์ไม่ได้)</li>
          <li>กด <strong>Send / Share</strong> (จะปิดการแจ้งเตือนก็ได้)</li>
        </ol>
        <div class="guide-warn">ต้องแชร์ให้ <strong>อีเมลของ service account</strong> (ลงท้าย <code>.iam.gserviceaccount.com</code>) ไม่ใช่อีเมล Google ของคุณเอง</div>
        <h4>ขั้นที่ 7: กรอกใน LASTRAGING</h4>
        <ol class="guide-steps">
          <li>ในหน้าเว็บ กดปุ่ม <strong>คลังดิบ</strong> บนแถบบน → กด <strong>ที่เก็บข้อมูล</strong></li>
          <li>เลือก <strong>Google Drive</strong></li>
          <li>วาง <strong>Folder ID</strong> หรือ URL ของโฟลเดอร์</li>
          <li>อัปโหลดไฟล์ <code>.json</code> ที่ดาวน์โหลดไว้ (หรือเปิดไฟล์แล้ววางข้อความ JSON ทั้งก้อน)</li>
          <li>กด <strong>ทดสอบ</strong> — ต้องขึ้น <code>ทดสอบผ่าน: เขียนและลบไฟล์ทดสอบในโฟลเดอร์ “LASTRAGING-raw” ได้</code></li>
          <li>กด <strong>บันทึก</strong></li>
        </ol>
        <h4>ขั้นที่ 8: ตรวจผล</h4>
        <ul>
          <li>หน้าคลังดิบจะแสดง <strong>ที่เก็บ: Google Drive</strong></li>
          <li>งานใหม่ที่ agent บันทึกจะไปที่ Google Drive โดยตรง</li>
          <li>งานเก่าที่เคยเก็บในเครื่องจะไม่แสดงหลังเปลี่ยนที่เก็บ (ยังอยู่ใน <code>config/raw/</code>)</li>
          <li>ไฟล์คีย์เก็บฝั่งเซิร์ฟเวอร์ที่ <code>config/storage.json</code> (สิทธิ์ <code>0600</code>, ไม่อยู่ใน git) และไม่ส่งกลับมาที่หน้าเว็บ — ครั้งต่อไปเว้นช่องคีย์ว่างได้</li>
          <li>เมื่อคลังดิบอยู่บน Google Drive การสำรองข้อมูลอัตโนมัติจะข้ามคลังดิบในเครื่องให้เอง</li>
        </ul>
        <h4>แก้ปัญหา (เจอบ่อย)</h4>
        <ul>
          <li><strong>Permission denied / 403 / insufficient permissions</strong> — ยังไม่ได้แชร์โฟลเดอร์ให้อีเมล service account หรือให้สิทธิ์น้อยกว่า Editor</li>
          <li><strong>Google Drive API has not been used in project</strong> — ยังไม่ได้กด Enable Drive API ในขั้นที่ 3 หรืออยู่ผิดโปรเจกต์ รอ 2–3 นาทีแล้วกดทดสอบใหม่</li>
          <li><strong>invalid_grant / DECODER routines / private key</strong> — ไฟล์คีย์ไม่ครบ ให้ใช้ปุ่มอัปโหลดไฟล์ JSON แทนการคัดลอก</li>
          <li><strong>File not found / Not Found</strong> — Folder ID ผิด ให้วาง URL ของโฟลเดอร์ทั้งเส้น หรือตรวจว่าลิงก์เป็นโฟลเดอร์ <code>LASTRAGING-raw</code></li>
          <li><strong>กรุณาใส่ Service account JSON</strong> — ยังไม่ได้อัปโหลดไฟล์ หรือไฟล์ไม่ใช่คีย์ JSON ของ service account</li>
          <li><strong>เปลี่ยนที่เก็บแล้วงานเก่าไม่ขึ้น</strong> — เป็นเรื่องปกติ งานเก่าอยู่ที่เก็บเดิม</li>
        </ul>
        <div class="guide-warn">ไฟล์คีย์ JSON เทียบเท่ารหัสผ่านของบัญชี service — อย่า commit ลง git และอย่าแชร์ ถ้าสงสัยว่ารั่ว ให้ลบคีย์ในแท็บ Keys แล้วสร้างใหม่</div>
      `,
      actions: [{ label: 'เปิดที่เก็บข้อมูล (คลังดิบ)', action: 'storage', primary: true }],
    },
    {
      id: 'raw',
      title: 'คลังดิบ — เก็บบันทึกงานของ agent',
      html: `
        <p>คลังดิบเก็บข้อมูลของแต่ละงานที่ agent ทำ เพื่อนำไปคัดกรองเป็นบทเรียนทีหลัง</p>
        <h4>งานเข้าคลังดิบได้อย่างไร</h4>
        <ul>
          <li>agent เรียก MCP tool <code>save_job</code> (ส่ง <code>task</code>, <code>events</code>, <code>diff</code>, <code>runtime</code>, <code>model</code>, <code>rules_used</code>, <code>tags</code>, <code>status</code>)</li>
          <li>หรือส่งผ่าน <code>POST /api/raw/jobs</code></li>
        </ul>
        <h4>1 งานเก็บบันทึกอะไรบ้าง</h4>
        <ul>
          <li><code>meta.json</code> — ข้อมูลย่อของงาน</li>
          <li><code>job.md</code> — งานเต็ม</li>
          <li><code>events.jsonl</code> — เหตุการณ์ทีละบรรทัด: <code>think</code>, <code>command</code>, <code>edit</code>, <code>error</code>, <code>note</code>, <code>result</code></li>
          <li><code>diff.patch</code> — ส่วนต่างของไฟล์ที่แก้</li>
        </ul>
        <ul>
          <li>ขนาดต่อ 1 งานไม่เกิน 1 MB (diff ไม่เกิน 500 KB, ผลลัพธ์คำสั่งเก็บท้ายสุด 2 KB) ถ้าเกินจะตัดและบันทึกว่าถูกตัด</li>
          <li><strong>ลบข้อมูลลับก่อนบันทึกเสมอ</strong> — API key, token, password, <code>Authorization: Bearer</code>, JWT, URL ที่มีรหัสผ่าน, บล็อก private key จะถูกแทนด้วย <code>[ลบแล้ว:ข้อมูลลับ]</code> ตอนเขียน</li>
          <li>เก็บ <strong>30 วัน</strong> (ตั้งได้ด้วย <code>LASTRAGING_RAW_DAYS</code>) ระบบลบงานเก่าตอนเปิดเซิร์ฟเวอร์และวันละครั้ง</li>
        </ul>
        <h4>ใช้งานหน้าเว็บ</h4>
        <ol class="guide-steps">
          <li>กดปุ่ม <strong>คลังดิบ</strong> บนแถบบน</li>
          <li>กดงานเพื่อดูเหตุการณ์, diff และ <code>job.md</code></li>
          <li><strong>ลบงานนี้</strong> / <strong>ลบทั้งหมด</strong> — ลบถาวร ไม่สามารถกู้คืนได้</li>
          <li><strong>ที่เก็บข้อมูล</strong> — เปลี่ยนระหว่างในเครื่อง (<code>config/raw/</code>) หรือ Google Drive (บทที่ 7)</li>
          <li><strong>คัดกรอง → บทเรียน</strong> — ส่งงานให้ worker ร่างการ์ดความรู้ (ต้องตั้งค่าโมเดลก่อน)</li>
        </ol>
        <div class="guide-tip">คลังดิบในเครื่องเก็บที่ <code>config/raw/&lt;วันที่&gt;/&lt;รหัสงาน&gt;/</code> ไม่อยู่ใน git — ถ้าเปิดสำรองอัตโนมัติไว้ ระบบจะสำรองคลังดิบในเครื่องให้เมื่อมีงานใหม่</div>
      `,
      actions: [{ label: 'เปิดคลังดิบ', action: 'raw', primary: true }],
    },
    {
      id: 'lessons',
      title: 'บทเรียน — คัดกรองงานดิบเป็นกฎที่ใช้ซ้ำได้',
      html: `
        <p><strong>บทเรียน</strong> คือการ์ดความรู้ที่สกัดจากงานในคลังดิบ — ดู แก้ และอนุมัติเป็นการ์ด/กฎใหม่ได้</p>
        <h4>ขั้นตอนการทำงาน</h4>
        <ol class="guide-steps">
          <li>ตั้งค่าโมเดลให้เรียบร้อยก่อน (บทที่ 6)</li>
          <li>ให้ agent บันทึกงานลงคลังดิบด้วย <code>save_job</code></li>
          <li>กดปุ่ม <strong>บทเรียน</strong> บนแถบบน แล้วกด <strong>คัดกรองคลังดิบ</strong></li>
          <li>worker จะอ่านงานที่ยังไม่เคยคัดกรอง (สูงสุด 5 งานล่าสุด, เนื้อหาย่อไม่เกินประมาณ 14,000 ตัวอักษร) แล้วร่างการ์ดให้</li>
          <li>การ์ดใหม่จะเป็น <strong>ฉบับร่าง</strong> — ระบบข้ามการ์ดซ้ำของเดิม และลบข้อมูลลับก่อนบันทึก</li>
          <li>งานที่คัดกรองแล้วจะไม่ถูกหยิบมาซ้ำ งานใหม่ที่เข้ามาทีหลังจะถูกคัดกรองเมื่อกดปุ่มอีกครั้ง</li>
        </ol>
        <h4>ดูและแก้การ์ด</h4>
        <ul>
          <li>กดการ์ดเพื่อดูหัวข้อ, บทเรียน, ใช้เมื่อไหร่, tags, กฎที่เกี่ยวข้อง และโมเดลที่ร่าง</li>
          <li>ปุ่ม <strong>ดูงานต้นฉบับ</strong> — ลิงก์ไปงานในคลังดิบที่ทำให้เกิดการ์ด</li>
          <li>ปุ่ม <strong>แก้ไข</strong> — แก้หัวข้อ, บทเรียน, ใช้เมื่อไหร่, tags, กฎที่เกี่ยวข้อง</li>
          <li>ตัวกรอง: ทั้งหมด / ฉบับร่าง / อนุมัติแล้ว</li>
        </ul>
        <h4>อนุมัติเป็นการ์ดกฎ</h4>
        <ol class="guide-steps">
          <li>เปิดการ์ดที่ต้องการ แล้วกด <strong>อนุมัติเป็นกฎ</strong></li>
          <li>ตรวจ/แก้ชื่อไฟล์กฎ (a-z, 0-9, <code>-</code>), หัวข้อ, priority และ tags</li>
          <li>กด <strong>อนุมัติและบันทึกเป็นกฎ</strong></li>
          <li>ระบบจะสร้าง <code>rules/&lt;ชื่อไฟล์&gt;.md</code> (มีหัวข้อ กฎ ใช้เมื่อไหร่ และที่มาพร้อมรหัสงานต้นฉบับ) และอัปเดต <code>rules/index.md</code></li>
          <li>หลังอนุมัติ การ์ดจะมีปุ่ม <strong>เปิดกฎ</strong> ไปที่กฎที่สร้างไว้</li>
        </ol>
        <div class="guide-warn">ระบบ <strong>ไม่สร้างไฟล์กฎ</strong> จนกว่าคุณจะกดอนุมัติ — ตรวจการ์ดและแก้ให้ถูกต้องก่อนทุกครั้ง</div>
        <p>การ์ดเก็บที่ <code>config/lessons/</code> (<code>cards/</code> และ <code>screened.json</code>) สิทธิ์ <code>0600</code> ไม่อยู่ใน git</p>
      `,
      actions: [{ label: 'เปิดบทเรียน', action: 'lessons', primary: true }],
    },
    {
      id: 'pwa',
      title: 'ติดตั้งเป็นแอป (PWA) และใช้บนมือถือ',
      html: `
        <p>หน้าเว็บเป็น PWA: ติดตั้งเป็นไอคอนได้ เปิดแล้วไม่มีแถบที่อยู่ของเบราว์เซอร์ และรองรับรอยบากบนมือถือ</p>
        <div class="guide-warn">ต้องเปิดผ่าน <strong>https</strong> (หรือ <code>http://localhost:3000</code> บนเครื่องเดียวกัน) เท่านั้น — ถ้าเปิดจากมือถือผ่าน <code>http://&lt;ไอพี&gt;:3000</code> จะติดตั้งไม่ได้</div>
        <h4>เดสก์ท็อป (Chrome / Edge)</h4>
        <ol class="guide-steps">
          <li>เปิดเว็บผ่าน https หรือ <code>http://localhost:3000</code></li>
          <li>กดไอคอนติดตั้งที่ขวาบนแถบที่อยู่ หรือ Menu → <strong>Install LASTRAGING</strong> (Edge ใช้ Apps → Install this site as an app)</li>
          <li>เปิดจากไอคอนบนเดสก์ท็อปหรือเมนูแอป</li>
        </ol>
        <h4>Android (Chrome)</h4>
        <ol class="guide-steps">
          <li>เปิดเว็บผ่าน https</li>
          <li>Menu (⋮) → <strong>Install app</strong> หรือ <strong>Add to Home screen</strong></li>
          <li>เปิดจากไอคอนในหน้าจอหลัก</li>
        </ol>
        <h4>iPhone / iPad (Safari)</h4>
        <ol class="guide-steps">
          <li>เปิดเว็บผ่าน https</li>
          <li>กดปุ่ม Share → <strong>Add to Home Screen</strong></li>
          <li>กด Add แล้วเปิดจากไอคอนในหน้าจอหลัก</li>
        </ol>
        <h4>ได้ https ง่าย ๆ บนมือถือด้วย Tailscale</h4>
        <ol class="guide-steps">
          <li>ติดตั้ง Tailscale บนเครื่องที่รันเซิร์ฟเวอร์ และบนมือถือ แล้วล็อกอินบัญชีเดียวกัน</li>
          <li>รัน <code>node web/server.mjs</code> (พอร์ต 3000)</li>
          <li>เปิดอีกหน้าต่างแล้วรัน <code>tailscale serve --bg 3000</code> แล้วดู URL ที่ได้ (รูปแบบ <code>https://&lt;ชื่อเครื่อง&gt;.&lt;tailnet&gt;.ts.net</code>)</li>
          <li>เปิด URL นั้นบนมือถือ (ต้องเปิด Tailscale ค้างไว้) แล้วติดตั้งเป็นแอปตามวิธีด้านบน</li>
          <li>ปิดเมื่อไม่ใช้: <code>tailscale serve --bg off</code></li>
        </ol>
        <p><code>tailscale serve</code> ให้ใบรับรอง https จริงบนชื่อ <code>.ts.net</code> และเปิดเฉพาะเครื่องใน tailnet ของคุณเท่านั้น ไม่ได้เปิดสู่สาธารณะ</p>
        <h4>หมายเหตุ</h4>
        <ul>
          <li>หน้าเว็บเก็บส่วนหน้าจอไว้ในเครื่องเพื่อเปิดได้เร็ว ส่วนกฎและการตั้งค่ายังต้องติดต่อเซิร์ฟเวอร์ LASTRAGING ทุกครั้ง</li>
          <li>ถ้าแก้หน้าเว็บแล้วแอปที่ติดตั้งไว้ยังเห็นของเก่า ให้ปิดแอปแล้วเปิดใหม่หนึ่งครั้ง</li>
          <li>ถ้าเซิร์ฟเวอร์ปิดอยู่ เปิดแอปแล้วจะโหลดข้อมูลไม่ได้</li>
        </ul>
      `,
    },
    {
      id: 'mcp',
      title: 'เชื่อม agent ทุกตัวผ่าน MCP',
      html: `
        <p>MCP server ของ LASTRAGING เปิด tool ชุดเดียวกันทั้งแบบ stdio และ HTTP:</p>
        <ul>
          <li><code>search_rules</code> — ค้นกฎจากคำถามหรือหัวข้องาน</li>
          <li><code>read_rule</code> — อ่านกฎเต็มหนึ่งไฟล์</li>
          <li><code>list_rules</code> — ดูรายการกฎทั้งหมดพร้อม id, title, priority, tags</li>
          <li><code>delegate_task</code> — ส่งงานย่อยให้ worker (โมเดลที่ตั้งไว้ในหน้าเว็บ) ทำหนึ่งครั้ง</li>
          <li><code>save_job</code> — บันทึกงานลงคลังดิบ (ลบข้อมูลลับก่อนบันทึกเสมอ)</li>
        </ul>
        <h4>แบบที่ 1: stdio (สำหรับรันไทม์ในเครื่อง)</h4>
        <pre><code>node mcp/server.mjs</code></pre>
        <p>ไม่ต้องใช้ dependency ต้องการ Node.js 18+ ตัวอย่าง config มีให้แล้วในโปรเจกต์:</p>
        <ul>
          <li>Claude Code — <code>.mcp.json</code> (รัน <code>/mcp</code> เพื่อตรวจ) หรือ <code>claude mcp add lastraging -- node mcp/server.mjs</code></li>
          <li>Cursor — <code>.cursor/mcp.json</code></li>
          <li>Antigravity — <code>.agents/mcp_config.json</code></li>
          <li>OpenCode — <code>opencode.json</code></li>
          <li>Codex — เพิ่มใน <code>~/.codex/config.toml</code>: <code>[mcp_servers.lastraging]</code> <code>command = "node"</code> <code>args = ["mcp/server.mjs"]</code></li>
          <li>Freebuff, CraftCode, LastCoDE — ใช้ command <code>node</code> และ args <code>mcp/server.mjs</code> ถ้ารับ stdio; ถ้าไม่รับให้ใช้ <code>adapters/universal-prompt.md</code> และ <code>node scripts/search.mjs</code></li>
        </ul>
        <p>รายละเอียดเพิ่มเติมดู <code>adapters/README.md</code> และ <code>mcp/README.md</code></p>
        <h4>แบบที่ 2: HTTP (สำหรับ ChatGPT / ไคลเอนต์ระยะไกล)</h4>
        <pre><code>node mcp/http.mjs</code></pre>
        <ul>
          <li>ค่าเริ่มต้นพอร์ต <code>3333</code>, path <code>/mcp</code> (POST), ตรวจสถานะที่ <code>GET /health</code></li>
          <li>ตั้งรหัสด้วย <code>MCP_TOKEN</code> ถ้าเปิดให้เครื่องอื่นเข้าถึง</li>
        </ul>
        <h4>ทุกครั้งที่ agent เริ่มงาน</h4>
        <ol class="guide-steps">
          <li>agent อ่าน <code>AGENTS.md</code> / <code>CLAUDE.md</code> ก่อน</li>
          <li>ค้นกฎที่เกี่ยวข้องด้วย <code>search_rules</code> แล้วอ่านด้วย <code>read_rule</code></li>
          <li>ทำตามกฎที่พบ และส่งงานพร้อมระบุไฟล์กฎที่ใช้</li>
        </ol>
        <div class="guide-tip">worker ที่ใช้ <code>delegate_task</code> จะเสียค่า token ของบัญชีคุณทุกครั้งที่เรียก และเห็นเฉพาะข้อความที่ส่งไป — ตรวจคำตอบของ worker ก่อนนำไปใช้เสมอ</div>
      `,
    },
    {
      id: 'faq',
      title: 'แก้ปัญหาเบื้องต้นและความปลอดภัย',
      html: `
        <h4>เปิดหน้าเว็บไม่ได้</h4>
        <ul>
          <li>ตรวจว่าเซิร์ฟเวอร์ยังรันอยู่ (<code>node web/server.mjs</code>) และไม่มี error ในหน้าต่างนั้น</li>
          <li>พอร์ต 3000 อาจถูกใช้อยู่ — ลอง <code>PORT=3001 node web/server.mjs</code> แล้วเปิด <code>http://localhost:3001</code></li>
          <li>เปิดจากมือถือในวง LAN ต้องใช้ IP ของเครื่องเซิร์ฟเวอร์และเปิดพอร์ตให้ถึงกัน</li>
        </ul>
        <h4>ลืม PIN / ต้องใส่ PIN ทุกครั้งหลังรีสตาร์ต</h4>
        <ul>
          <li>ลืม PIN: ลบ <code>config/pin.json</code> แล้วรีสตาร์ตเซิร์ฟเวอร์ จากนั้นตั้งรหัสใหม่</li>
          <li>เซสชันเก็บในหน่วยความจำเซิร์ฟเวอร์ — รีสตาร์ตแล้วต้องใส่รหัสใหม่ (คุกกี้ 7 วันใช้ได้จนกว่าเซิร์ฟเวอร์จะรีสตาร์ต)</li>
        </ul>
        <h4>ตั้งค่าโมเดล / คัดกรองไม่ผ่าน</h4>
        <ul>
          <li>กด “ตรวจคีย์ก่อนบันทึก” แล้วอ่านข้อความ error — คีย์ผิด/หมดอายุ/ไม่มีเครดิตพบบ่อยที่สุด</li>
          <li>ตรวจ URL ของ API ว่าตรงกับผู้ให้บริการ (เทมเพลตใส่ให้อัตโนมัติ)</li>
          <li>Ollama ต้องรันอยู่ในเครื่องก่อน และ URL ต้องเปิดได้จากเครื่องที่รัน LASTRAGING</li>
          <li>ดูรายละเอียดในบทที่ 6 อีกครั้ง</li>
        </ul>
        <h4>Google Drive ทดสอบไม่ผ่าน</h4>
        <ul>
          <li>ตรวจว่าแชร์โฟลเดอร์ให้ <code>client_email</code> ของ service account แล้ว และสิทธิ์เป็น <strong>Editor</strong></li>
          <li>ตรวจว่าเปิด Google Drive API ในโปรเจกต์เดียวกับที่สร้างคีย์แล้ว (รอ 2–3 นาทีหลังเปิด)</li>
          <li>ตรวจ Folder ID ว่ามาจาก URL ของโฟลเดอร์ที่แชร์</li>
          <li>ดูรายการแก้ปัญหาในบทที่ 7</li>
        </ul>
        <h4>สำรองข้อมูลอัตโนมัติไม่ผ่าน</h4>
        <ul>
          <li>“ห้ามเลือกโฟลเดอร์ในโปรเจกต์” — เลือกพาธนอกโฟลเดอร์ LASTRAGING เช่น <code>~/LASTRAGING-backups</code></li>
          <li>“สร้างหรือเขียนโฟลเดอร์สำรองไม่ได้” — ตรวจสิทธิ์เขียนของโฟลเดอร์ หรือเลือกพาธอื่น</li>
          <li>บนมือถือ Termux ให้ตรวจว่าแอปมีสิทธิ์เข้าถึงโฟลเดอร์ที่เลือก</li>
        </ul>
        <h4>ข้อมูลเก็บที่ไหน</h4>
        <ul>
          <li>กฎ: <code>rules/*.md</code> · เอกสารอ้างอิง: <code>rules/&lt;id&gt;/</code></li>
          <li>สำเนาสำรองรายกฎ: <code>config/backups/</code> · สำรองทั้งชุด: โฟลเดอร์ที่คุณเลือก</li>
          <li>คลังดิบ: <code>config/raw/</code> หรือ Google Drive · บทเรียน: <code>config/lessons/</code></li>
          <li>คีย์และรหัส: <code>config/model.json</code>, <code>config/pin.json</code>, <code>config/storage.json</code>, <code>config/auto-backup.json</code></li>
          <li>ไฟล์ใน <code>config/</code> ไม่อยู่ใน git และคีย์/รหัสไม่แสดงกลับมาที่หน้าเว็บ</li>
        </ul>
        <h4>อยากเริ่มใหม่ทั้งหมด</h4>
        <div class="guide-warn">การลบโฟลเดอร์ <code>config/</code> จะลบ PIN, คีย์โมเดล, คีย์ Google Drive, คลังดิบ และบทเรียนทั้งหมด — กฎใน <code>rules/</code> ยังอยู่ครบ ทำเมื่อตั้งใจเท่านั้น</div>
        <h4>ความปลอดภัยเบื้องต้น</h4>
        <ul>
          <li>อย่า commit ไฟล์ใน <code>config/</code> และอย่าแชร์ไฟล์คีย์ JSON</li>
          <li>ไม่เปิดเซิร์ฟเวอร์สู่สาธารณะโดยตรง — ใช้ Tailscale หรือตั้ง PIN ที่คาดเดายาก</li>
          <li>ถ้าใช้ MCP HTTP ให้ตั้ง <code>MCP_TOKEN</code></li>
        </ul>
        <div class="guide-tip">ทบทวนบทไหนก็ได้จากเมนูด้านซ้าย — และเปิดคู่มือซ้ำได้ทุกเมื่อจากปุ่ม “คู่มือ” บนแถบบน</div>
      `,
      actions: [
        { label: 'เปิดตั้งค่าโมเดล', action: 'model' },
        { label: 'เปิดที่เก็บข้อมูล', action: 'storage' },
      ],
    },
  ],
};
