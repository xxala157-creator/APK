# OpenWorld 3D Multiplayer (Android APK + Authoritative Server)

เกม **3D Open World Multiplayer** ที่ออกแบบมาเพื่อเล่นผ่าน **Android APK** โดยเฉพาะ พร้อมเซิร์ฟเวอร์ Multiplayer จริง (WebSocket + SQLite + Server-side Anti-Cheat)

## โครงสร้างโปรเจกต์
- `server/` — Authoritative Multiplayer Server (Node.js + `ws` + `node:sqlite`)
  - ระบบล็อกอิน/สร้างตัวละคร และบันทึกข้อมูลลง SQLite (`openworld.db`)
  - ซิงก์ตำแหน่งผู้เล่นและยานพาหนะแบบ Real-time (20Hz)
  - ป้องกันการโกงฝั่งเซิร์ฟเวอร์ (ตรวจจับ Speed Hack / Teleport, ตรวจระยะเก็บทรัพยากร/ขึ้นรถ, ตรวจเงินและไอเทม)
  - ระบบกลางวัน-กลางคืน, ภารกิจ (Quests), เศรษฐกิจ/ร้านค้า (Shop), สถานที่ลับ (Secrets), และกิจกรรม Co-op Rally
- `android/` — แอป Android Native (Kotlin + Hardware-accelerated WebView + Three.js 3D Engine แบบออฟไลน์ใน APK)
  - เมือง (`Metro Harbor City`), หมู่บ้าน (`Greenleaf Village`), ป่า (`Whispering Woods`), ภูเขาหิมะ (`Frostpeak Mountains`), ทะเลและเกาะลับ (`Azure Sea & Island`) พร้อมถนนเชื่อมต่อ
  - ระบบควบคุมสำหรับมือถือ (Virtual Joystick + ลากจอหมุนกล้อง + ปุ่ม Jump / Sprint / Interact / Drive)
  - Minimap, แชทกับผู้เล่นอื่น, ร้านค้า, เควส, และ Co-op Rally

## วิธีรันเซิร์ฟเวอร์ Multiplayer
```bash
cd server
npm install
npm test   # รันชุดทดสอบระบบเซิร์ฟเวอร์
npm start  # เปิดเซิร์ฟเวอร์ที่ port 8080
```

## วิธี Build ไฟล์ APK
```bash
cd android
gradle assembleDebug --no-daemon
```
ไฟล์ APK จะอยู่ที่ `android/app/build/outputs/apk/debug/app-debug.apk`
(และสามารถดาวน์โหลดได้จากแท็บ **Actions** บน GitHub หรือหน้า **Releases**)
