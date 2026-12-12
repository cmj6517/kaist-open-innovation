// 임시 진단용: Vercel 서버리스 환경에서 FormSubmit 도달 여부 확인 (검증 후 삭제 예정)
module.exports = async (req, res) => {
  const out = { target: "https://formsubmit.co/ajax/cmj6517@gmail.com" };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const r = await fetch(out.target, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Origin": "https://kaist-open-innovation.vercel.app",
        "Referer": "https://kaist-open-innovation.vercel.app/",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      },
      body: JSON.stringify({
        _subject: "[KAIST Open Innovation] 담당: 최명재 창업교수 (mj1234@kaist.ac.kr) · 연결 신청 진단",
        _template: "table",
        _captcha: "false",
        name: "serverless probe",
        message: "Vercel 함수에서 FormSubmit 도달 여부 진단용 요청입니다."
      }),
      signal: controller.signal
    });
    clearTimeout(timer);
    const text = await r.text();
    out.status = r.status;
    out.ok = r.ok;
    out.body = text.slice(0, 500);
  } catch (e) {
    out.error = String(e && e.message || e);
  }
  res.status(200).json(out);
};
