/* ============================================================
   KAIST Open Innovation 플랫폼 — 데이터 레이어
   * 공시(DART)·특허·연구과제·기술이전 데이터는 실제 공시·기관 정보를
     참고해 재구성한 "예시 데이터"입니다. (체험 버전)
   * 실제 연동 시 동일한 스키마로 DART OpenAPI / KAIST 내부 DB 데이터를 주입합니다.
   ============================================================ */

const CONTACT = {
  name: "최명재 창업교수",
  org: "KAIST 창업원",
  email: "mj1234@kaist.ac.kr",
  label: "KAIST 창업원 최명재 창업교수"
};

const SECTORS = {
  semicon:  { label: "반도체",       color: "#0A4DA2" },
  battery:  { label: "이차전지",     color: "#11794B" },
  bio:      { label: "바이오·제약",  color: "#8A3F7E" },
  robot:    { label: "로보틱스",     color: "#1F6F8B" },
  space:    { label: "우주·위성",    color: "#274B8F" },
  energy:   { label: "에너지·원전",  color: "#A2741B" },
  quantum:  { label: "양자·보안",    color: "#4A3F9E" },
  ai:       { label: "AI·SW",        color: "#0F6E6E" },
  mobility: { label: "모빌리티",     color: "#8A5A2B" },
  materials:{ label: "소재·공정",    color: "#5A6472" }
};

/* 산업 도메인 시너지 인접도 (동일 100 / 인접 58 / 원거리 18) */
const SECTOR_ADJ = {
  semicon:  ["ai", "materials", "quantum"],
  ai:       ["semicon", "robot", "mobility"],
  battery:  ["materials", "energy", "mobility"],
  bio:      ["materials"],
  robot:    ["ai", "mobility", "materials"],
  space:    ["semicon", "materials", "quantum"],
  energy:   ["battery", "materials", "mobility"],
  quantum:  ["semicon", "space", "ai"],
  mobility: ["battery", "ai", "robot", "energy"],
  materials:["semicon", "battery", "energy", "robot"]
};

/* ---------- 기술 개념 사전 (동의어 매칭) ---------- */
const CONCEPTS = [
  { id: "hbm",              label: "HBM",              group: "semicon", terms: ["hbm", "고대역폭메모리", "고대역폭 메모리", "hbm3", "hbm4", "초고대역"] },
  { id: "advanced_packaging", label: "첨단 패키징",     group: "semicon", terms: ["첨단패키징", "첨단 패키징", "패키징", "2.5d", "3d ic", "칩렛", "chiplet"] },
  { id: "tsv",              label: "TSV",              group: "semicon", terms: ["tsv", "실리콘관통전극", "실리콘 관통전극", "관통전극"] },
  { id: "hybrid_bonding",   label: "하이브리드 본딩",   group: "semicon", terms: ["하이브리드본딩", "하이브리드 본딩", "hybrid bonding", "본더", "웨이퍼 본딩"] },
  { id: "interposer",       label: "인터포저",          group: "semicon", terms: ["인터포저", "interposer", "실리콘 브릿지"] },
  { id: "pcb",              label: "고다층 PCB",        group: "semicon", terms: ["pcb", "기판", "고다층", "패키지 기판"] },
  { id: "ald",              label: "ALD 박막",          group: "materials", terms: ["ald", "원자층증착", "원자층 증착", "박막증착"] },
  { id: "thin_film",        label: "박막·코팅",         group: "materials", terms: ["박막", "코팅", "증착", "에피택시"] },
  { id: "power_semi",       label: "전력반도체",        group: "semicon", terms: ["전력반도체", "전력 반도체", "sic", "전력소자", "gan"] },
  { id: "gan",              label: "GaN",              group: "semicon", terms: ["gan", "질화갈륨", "질화 갈륨"] },
  { id: "ai_accelerator",   label: "AI 가속기",         group: "ai",      terms: ["ai가속기", "ai 가속기", "npu", "가속기", "추론칩", "gpu"] },
  { id: "edge_ai",          label: "온디바이스 AI",     group: "ai",      terms: ["온디바이스", "엣지ai", "엣지 ai", "경량화", "저전력 추론"] },
  { id: "llm",              label: "LLM",              group: "ai",      terms: ["llm", "거대언어모델", "언어모델", "파운데이션모델", "파운데이션 모델", "하이퍼클로바", "생성형"] },
  { id: "mlops",            label: "MLOps·인프라",      group: "ai",      terms: ["mlops", "데이터센터", "학습 인프라", "학습인프라", "추론 인프라"] },
  { id: "computer_vision",  label: "컴퓨터 비전",       group: "ai",      terms: ["비전", "컴퓨터비전", "영상인식", "3d 비전"] },
  { id: "solid_state",      label: "전고체 전지",       group: "battery", terms: ["전고체", "전고체배터리", "고체전지", "리튬황"] },
  { id: "electrolyte",      label: "고체전해질",        group: "battery", terms: ["고체전해질", "전해질", "황화물", "계면", "리튬이온전도도"] },
  { id: "silicon_anode",    label: "실리콘 음극재",     group: "battery", terms: ["실리콘음극재", "실리콘 음극재", "음극재", "실리콘"] },
  { id: "cathode",          label: "양극재",            group: "battery", terms: ["양극재", "하이니켈", "ncm", "캐소드"] },
  { id: "dry_electrode",    label: "건식 전극",         group: "battery", terms: ["건식전극", "건식 전극", "건식공정"] },
  { id: "recycling",        label: "폐배터리 리사이클", group: "battery", terms: ["리사이클", "재활용", "폐배터리", "슬래그"] },
  { id: "bms",              label: "BMS",              group: "battery", terms: ["bms", "배터리관리", "배터리 관리", "열폭주", "수명예측"] },
  { id: "adc",              label: "ADC",              group: "bio",     terms: ["adc", "항체-약물", "항체약물", "항체 결합체", "페이로드"] },
  { id: "antibody",         label: "항체·이중항체",      group: "bio",     terms: ["항체", "이중항체", "바이오베터", "표적항암"] },
  { id: "mrna",             label: "mRNA",             group: "bio",     terms: ["mrna", "메신저rna", "백신", "lnp"] },
  { id: "cell_therapy",     label: "세포치료제",        group: "bio",     terms: ["세포치료", "cart", "줄기세포", "재생의료"] },
  { id: "radiopharm",       label: "방사성의약품",      group: "bio",     terms: ["방사성의약품", "rlt", "액티늄", "루테튬", "동위원소"] },
  { id: "cdmo",             label: "CDMO·공정개발",     group: "bio",     terms: ["cdmo", "위탁생산", "공정개발", "배양", "정제"] },
  { id: "biomarker",        label: "바이오마커",        group: "bio",     terms: ["바이오마커", "진단", "동반진단", "임상"] },
  { id: "humanoid",         label: "휴머노이드",        group: "robot",   terms: ["휴머노이드", "humanoid", "이족보행", "안드로이드"] },
  { id: "locomotion",       label: "보행·구동 제어",     group: "robot",   terms: ["보행", "구동", "액추에이터", "관절", "착용"] },
  { id: "manipulation",     label: "매니퓰레이션",      group: "robot",   terms: ["매니퓰레이션", "그리퍼", "로봇핸드", "파지", "조작"] },
  { id: "cobot",            label: "협동로봇",          group: "robot",   terms: ["협동로봇", "cobot", "산업용로봇", "로봇팔"] },
  { id: "tactile",          label: "촉각센서",          group: "robot",   terms: ["촉각", "힘센서", "촉감", "전자피부"] },
  { id: "leo_sat",          label: "저궤도 위성",       group: "space",   terms: ["저궤도", "위성통신", "위성", "leo", "초소형위성"] },
  { id: "antenna",          label: "위성 안테나",       group: "space",   terms: ["안테나", "빔포밍", "위상배열", "지상국"] },
  { id: "payload",          label: "위성 탑재체",       group: "space",   terms: ["탑재체", "광통신", "위성레이저", "링크"] },
  { id: "sar",              label: "SAR 영상",          group: "space",   terms: ["sar", "영상레이더", "원격탐사", "위성영상"] },
  { id: "smr",              label: "SMR",              group: "energy",  terms: ["smr", "소형모듈원전", "소형모듈원자로", "원자로", "i-smr"] },
  { id: "hydrogen",         label: "수소",             group: "energy",  terms: ["수소", "수소혼소", "수소환원", "블루수소"] },
  { id: "electrolysis",     label: "수전해",           group: "energy",  terms: ["수전해", "전해조", "그린수소", "soec"] },
  { id: "ammonia",          label: "암모니아",         group: "energy",  terms: ["암모니아", "블루암모니아", "수소운반체"] },
  { id: "fuel_cell",        label: "연료전지",         group: "energy",  terms: ["연료전지", "스택", "수소전기"] },
  { id: "ccs",              label: "탄소 포집",        group: "energy",  terms: ["ccus", "ccs", "탄소포집", "이산화탄소"] },
  { id: "qkd",              label: "양자암호통신",      group: "quantum", terms: ["양자암호", "qkd", "양자통신", "양자키분배"] },
  { id: "pqc",              label: "양자내성암호",      group: "quantum", terms: ["양자내성암호", "pqc", "양자내성", "내성암호"] },
  { id: "quantum_computing",label: "양자컴퓨팅",        group: "quantum", terms: ["양자컴퓨터", "양자컴퓨팅", "큐비트", "양자게이트"] },
  { id: "quantum_sensor",   label: "양자센서",         group: "quantum", terms: ["양자센서", "원자시계", "자기센서", "양자측정"] },
  { id: "sdv",              label: "SDV",              group: "mobility",terms: ["sdv", "소프트웨어정의", "차량 소프트웨어", "전장"] },
  { id: "autonomous",       label: "자율주행",         group: "mobility",terms: ["자율주행", "라이다", "ad 레벨", "주행제어"] },
  { id: "hydrogen_mobility",label: "수소 모빌리티",     group: "mobility",terms: ["수소차", "수소모빌리티", "수소버스", "수소트램"] },
  { id: "metamaterial",     label: "메타물질",         group: "materials",terms: ["메타물질", "초격자", "광결정"] },
  { id: "composite",        label: "복합소재",         group: "materials",terms: ["복합소재", "탄소섬유", "cfrp", "경량화 소재"] },
  { id: "thermal",          label: "열관리",           group: "materials",terms: ["열관리", "방열", "냉각", "열계면"] }
];

const CONCEPT_MAP = Object.fromEntries(CONCEPTS.map(c => [c.id, c]));

/* ---------- DART 공시 (예시 재구성) ---------- */
const DISCLOSURES = [
  {
    id: "d-samsung-hbm4", company: "삼성전자", ticker: "005930", market: "KOSPI", sector: "semicon",
    type: "facility", date: "2026-11-14", title: "HBM4 대응 첨단 패키징 라인 신규 시설투자 결정",
    summary: "HBM4 및 AI 가속기향 2.5D 첨단 패키징 생산능력 확보를 위해 TSV·인터포저 라인 신규 투자. 하이브리드 본딩 공정 내재화 포함.",
    concepts: ["hbm", "advanced_packaging", "tsv", "interposer", "hybrid_bonding"]
  },
  {
    id: "d-skhynix-hbm4", company: "SK하이닉스", ticker: "000660", market: "KOSPI", sector: "semicon",
    type: "facility", date: "2026-10-29", title: "HBM4 양산능력 확대 및 MR-MUF 공정 고도화 투자",
    summary: "HBM4 12단 적층 양산 캐파 확대와 웨이퍼 레벨 패키징 열관리 개선을 위한 설비 투자.",
    concepts: ["hbm", "tsv", "advanced_packaging", "thermal"]
  },
  {
    id: "d-hanmi-hybrid", company: "한미반도체", ticker: "042700", market: "KOSDAQ", sector: "semicon",
    type: "purpose", date: "2026-09-18", title: "하이브리드 본딩 장비 신규 사업목적 추가",
    summary: "HBM·칩렛 패키징용 웨이퍼-투-웨이퍼 하이브리드 본딩 장비 사업 진출을 위한 사업목적 추가.",
    concepts: ["hybrid_bonding", "advanced_packaging", "hbm"]
  },
  {
    id: "d-isu-pcb", company: "이수페타시스", ticker: "007660", market: "KOSPI", sector: "semicon",
    type: "facility", date: "2026-08-07", title: "AI 가속기용 고다층 PCB 신규 공장 투자",
    summary: "AI 서버·가속기용 30층 이상 고다층 MLB 기판 생산을 위한 신규 공장 및 설비 투자.",
    concepts: ["pcb", "ai_accelerator", "advanced_packaging"]
  },
  {
    id: "d-hpsp-power", company: "HPSP", ticker: "403870", market: "KOSDAQ", sector: "semicon",
    type: "purpose", date: "2026-07-22", title: "고압수소 어닐링 장비 응용분야 확대 (전력반도체·GAA)",
    summary: "고압 수소 어닐링 공정을 SiC·GaN 전력반도체 및 GAA 채널 공정으로 확대 적용하기 위한 사업목적 추가.",
    concepts: ["ald", "power_semi", "gan", "thin_film"]
  },
  {
    id: "d-sdisolid", company: "삼성SDI", ticker: "006400", market: "KOSPI", sector: "battery",
    type: "facility", date: "2026-11-03", title: "전고체 배터리 파일럿 라인 신규 투자",
    summary: "황화물계 고체전해질 기반 전고체 배터리 파일럿 라인 구축 및 양극재·계면 공정 설비 투자.",
    concepts: ["solid_state", "electrolyte", "cathode", "dry_electrode"]
  },
  {
    id: "d-ecopro-si", company: "에코프로비엠", ticker: "247540", market: "KOSDAQ", sector: "battery",
    type: "purpose", date: "2026-10-11", title: "실리콘 음극재·건식 전극 사업목적 추가",
    summary: "실리콘-탄소 복합 음극재와 건식 전극 공정 기반 차세대 하이니켈 양극재 사업목적 추가.",
    concepts: ["silicon_anode", "cathode", "dry_electrode", "composite"]
  },
  {
    id: "d-lges-solid", company: "LG에너지솔루션", ticker: "373220", market: "KOSPI", sector: "battery",
    type: "rnd", date: "2026-09-30", title: "리튬황·전고체 전지 개발 및 지능형 BMS 연구",
    summary: "차세대 전지 소재 개발과 열폭주 조기감지·수명예측 AI BMS 고도화 공동연구 과제 착수.",
    concepts: ["solid_state", "electrolyte", "bms", "silicon_anode"]
  },
  {
    id: "d-posco-anode", company: "포스코퓨처엠", ticker: "003670", market: "KOSPI", sector: "battery",
    type: "facility", date: "2026-08-25", title: "음극재 3공장 신규 시설투자 및 폐배터리 리사이클 설비",
    summary: "실리콘 음극재 혼합 라인과 폐배터리 슬래그 기반 리튬 회수 설비 신규 투자.",
    concepts: ["silicon_anode", "recycling", "cathode"]
  },
  {
    id: "d-celltrion-adc", company: "셀트리온", ticker: "068270", market: "KOSPI", sector: "bio",
    type: "purpose", date: "2026-11-20", title: "ADC 신약 파이프라인 사업목적 추가",
    summary: "항체-약물 접합체(ADC) 신약 개발 및 자체 생산을 위한 사업목적 추가, 3개 후보물질 임상 진입 계획.",
    concepts: ["adc", "antibody", "cdmo", "biomarker"]
  },
  {
    id: "d-alteogen-formulation", company: "알테오젠", ticker: "196170", market: "KOSDAQ", sector: "bio",
    type: "rnd", date: "2026-10-02", title: "하이브로자임 피하투여 제형전환 기술 개발",
    summary: "재조합 히알루로니다제 기반 정맥→피하 투여 제형전환 기술 개발 및 항체 의약품 적용 확대.",
    concepts: ["antibody", "adc", "cdmo"]
  },
  {
    id: "d-yuhan-nsclc", company: "유한양행", ticker: "000100", market: "KOSPI", sector: "bio",
    type: "rnd", date: "2026-09-04", title: "비소세포폐암 표적항암제·이중항체 공동개발",
    summary: "표적항암제 후속 물질과 이중항체 기반 차세대 폐암 치료제 공동개발 및 바이오마커 동반진단 개발.",
    concepts: ["antibody", "adc", "biomarker"]
  },
  {
    id: "d-sambio-adc", company: "삼성바이오로직스", ticker: "207940", market: "KOSPI", sector: "bio",
    type: "facility", date: "2026-11-08", title: "ADC 전용 생산라인 및 mRNA CDMO 신규 투자",
    summary: "ADC 전용 conjugation 라인과 mRNA 원료의약품 CDMO 설비 신규 투자.",
    concepts: ["adc", "mrna", "cdmo", "cell_therapy"]
  },
  {
    id: "d-skbp-rlt", company: "SK바이오팜", ticker: "326030", market: "KOSPI", sector: "bio",
    type: "purpose", date: "2026-07-16", title: "방사성의약품(RLT) 사업목적 추가",
    summary: "루테튬·액티늄 기반 방사성리간드치료제 개발 및 동위원소 공급망 확보를 위한 사업목적 추가.",
    concepts: ["radiopharm", "biomarker", "cdmo"]
  },
  {
    id: "d-rainbow-humanoid", company: "레인보우로보틱스", ticker: "277810", market: "KOSDAQ", sector: "robot",
    type: "rnd", date: "2026-10-24", title: "휴머노이드 이족보행·매니퓰레이션 고도화 연구개발",
    summary: "인간형 이족보행 로봇의 보행 안정화 제어와 양팔 매니퓰레이션, 촉각 기반 파지 기술 개발.",
    concepts: ["humanoid", "locomotion", "manipulation", "tactile"]
  },
  {
    id: "d-hyundairotem-physicalai", company: "현대로템", ticker: "064350", market: "KOSPI", sector: "robot",
    type: "facility", date: "2026-09-12", title: "피지컬 AI 로봇 실증센터 신규 투자",
    summary: "휴머노이드·무인주행 로봇 실증 라인과 시뮬레이션 기반 학습 인프라 신규 투자.",
    concepts: ["humanoid", "manipulation", "autonomous", "mlops"]
  },
  {
    id: "d-doosan-cobot", company: "두산로보틱스", ticker: "454910", market: "KOSPI", sector: "robot",
    type: "purpose", date: "2026-08-19", title: "AI 비전 결합 협동로봇 사업목적 추가",
    summary: "3D 비전·힘제어 결합 협동로봇 셀과 조작 지능 소프트웨어 사업목적 추가.",
    concepts: ["cobot", "manipulation", "computer_vision", "tactile"]
  },
  {
    id: "d-hanwha-satcom", company: "한화에어로스페이스", ticker: "012450", market: "KOSPI", sector: "space",
    type: "facility", date: "2026-11-11", title: "저궤도 위성통신 안테나·탑재체 신규 시설투자",
    summary: "저궤도 위성통신용 위상배열 안테나와 광통신 탑재체 생산설비 신규 투자.",
    concepts: ["leo_sat", "antenna", "payload", "sar"]
  },
  {
    id: "d-contec-ground", company: "컨텍", ticker: "451760", market: "KOSDAQ", sector: "space",
    type: "purpose", date: "2026-09-25", title: "위성 지상국·SAR 영상 서비스 사업목적 추가",
    summary: "지상국 안테나 시스템과 SAR 위성영상 활용 서비스 사업목적 추가.",
    concepts: ["antenna", "sar", "payload", "leo_sat"]
  },
  {
    id: "d-doosan-smr", company: "두산에너빌리티", ticker: "034020", market: "KOSPI", sector: "energy",
    type: "facility", date: "2026-10-15", title: "SMR 주기기 제작설비 및 수소 혼소 가스터빈 투자",
    summary: "소형모듈원전 주기기 제작설비 확충과 수소 혼소 가스터빈 실증 설비 투자.",
    concepts: ["smr", "hydrogen", "fuel_cell"]
  },
  {
    id: "d-kepco-ect-smr", company: "한전기술", ticker: "052690", market: "KOSPI", sector: "energy",
    type: "rnd", date: "2026-08-13", title: "SMR 설계·수전해 수소 생산 기술 개발",
    summary: "i-SMR 계통설계 고도화와 고온 수전해(SOEC) 기반 수소 생산 기술 개발 과제 착수.",
    concepts: ["smr", "electrolysis", "hydrogen"]
  },
  {
    id: "d-hanwha-ammonia", company: "한화솔루션", ticker: "009830", market: "KOSPI", sector: "energy",
    type: "purpose", date: "2026-07-29", title: "수전해·블루암모니아 사업목적 추가",
    summary: "알칼라인 수전해 스택 양산과 블루암모니아 수소운반체 사업목적 추가.",
    concepts: ["electrolysis", "ammonia", "hydrogen", "ccs"]
  },
  {
    id: "d-skt-quantum", company: "SK텔레콤", ticker: "017670", market: "KOSPI", sector: "quantum",
    type: "purpose", date: "2026-10-08", title: "양자암호통신·양자내성암호 사업목적 추가",
    summary: "양자키분배(QKD) 네트워크와 양자내성암호(PQC) 전환 솔루션 사업목적 추가.",
    concepts: ["qkd", "pqc", "quantum_sensor"]
  },
  {
    id: "d-dream-pqc", company: "드림시큐리티", ticker: "203650", market: "KOSDAQ", sector: "quantum",
    type: "rnd", date: "2026-09-09", title: "양자내성암호(PQC) 인증모듈 개발",
    summary: "PQC 기반 인증·키관리 모듈 개발과 국가 암호모듈 검증 대응 과제.",
    concepts: ["pqc", "qkd"]
  },
  {
    id: "d-naver-ai-dc", company: "네이버", ticker: "035420", market: "KOSPI", sector: "ai",
    type: "facility", date: "2026-11-06", title: "AI 데이터센터·하이퍼클로바X 추론 인프라 투자",
    summary: "생성형 AI 추론 인프라와 GPU 클러스터, AI 반도체 협력 기반 데이터센터 신규 투자.",
    concepts: ["llm", "ai_accelerator", "mlops", "thermal"]
  },
  {
    id: "d-kakao-ondevice", company: "카카오", ticker: "035720", market: "KOSPI", sector: "ai",
    type: "rnd", date: "2026-08-28", title: "경량 LLM·온디바이스 AI 추론 최적화 개발",
    summary: "경량 언어모델 압축·양자화와 온디바이스 추론 최적화 기술 개발.",
    concepts: ["llm", "edge_ai", "mlops", "ai_accelerator"]
  },
  {
    id: "d-hyundai-sdv", company: "현대자동차", ticker: "005380", market: "KOSPI", sector: "mobility",
    type: "facility", date: "2026-09-21", title: "수소연료전지·SDV 소프트웨어 신규 투자",
    summary: "수소연료전지 스택 생산능력 확대와 SDV 소프트웨어 개발센터, 자율주행 검증 설비 투자.",
    concepts: ["fuel_cell", "hydrogen_mobility", "sdv", "autonomous"]
  }
];

/* ---------- KAIST 연구실 · 특허 · 과제 · 이전기술 (예시 데이터) ---------- */
const LABS = [
  {
    id: "lab-hbm-pkg", name: "초고대역 메모리 패키징 연구실", dept: "전기및전자공학부", pi: "박세진",
    email: "sejin.park@kaist.ac.kr", sectors: ["semicon", "ai"], concepts: ["hbm", "advanced_packaging", "tsv", "interposer", "hybrid_bonding", "thermal"],
    trl: 6, summary: "HBM 적층·TSV·하이브리드 본딩 공정과 2.5D 인터포저 열기계 신뢰성을 연구합니다. 국내 메모리·장비사와 공동과제를 수행 중입니다.",
    patents: [
      { no: "10-2024-0031457", kind: "출원", title: "HBM용 TSV 기반 2.5D 인터포저 적층 구조 및 제조방법" },
      { no: "10-2457812", kind: "등록", title: "하이브리드 본딩 계면 저온 열처리 방법" },
      { no: "10-2391554", kind: "등록", title: "초박형 실리콘 인터포저 및 그 제조방법" },
      { no: "10-2025-0012088", kind: "출원", title: "적층 메모리 열계면 저항 측정 장치" }
    ],
    projects: [
      { name: "AI 반도체 초고대역 패키징 핵심기술 개발", funder: "산업통상자원부", period: "2024.04~2027.03", code: "2024-IT-0231" },
      { name: "차세대 메모리 패키징 신뢰성 평가 기반구축", funder: "KAIST-KOAS 공동", period: "2025.01~2026.12", code: "KOAS-25-014" }
    ],
    techs: [
      { name: "HBM4용 TSV·하이브리드 본딩 공정 패키지", trl: 6, mode: "기술이전(라이선싱)", note: "12단 적층 기준 시제품 검증 완료" },
      { name: "2.5D 인터포저 열기계 신뢰성 설계 소프트웨어", trl: 5, mode: "공동연구·실시권", note: "유사 환경 검증 단계" }
    ]
  },
  {
    id: "lab-ai-chip", name: "초저전력 AI 반도체 설계 연구실", dept: "전기및전자공학부", pi: "이한결",
    email: "hangyeol.lee@kaist.ac.kr", sectors: ["semicon", "ai"], concepts: ["ai_accelerator", "edge_ai", "llm", "mlops", "power_semi"],
    trl: 5, summary: "NPU 아키텍처와 온디바이스 추론 가속, 근사연산 기반 초저전력 설계를 연구합니다.",
    patents: [
      { no: "10-2023-0187420", kind: "등록", title: "희소 행렬 가속을 위한 재구성 가능 NPU 아키텍처" },
      { no: "10-2025-0023311", kind: "출원", title: "온디바이스 언어모델 양자화 추론 장치" },
      { no: "10-2418830", kind: "등록", title: "전력 도메인 분할형 AI 가속기 및 동작방법" }
    ],
    projects: [
      { name: "엣지 지능형 반도체 설계기술 개발", funder: "과학기술정보통신부", period: "2023.06~2026.05", code: "NRF-2023-0417" },
      { name: "초저전력 생성형 AI 추론 가속기", funder: "산업통상자원부", period: "2025.03~2028.02", code: "2025-AI-0088" }
    ],
    techs: [
      { name: "경량 LLM용 NPU IP 및 컴파일러", trl: 5, mode: "기술이전(라이선싱)", note: "FPGA 기반 검증 완료" },
      { name: "초저전력 엣지 추론 SoC 설계", trl: 4, mode: "공동연구", note: "시작품 단계" }
    ]
  },
  {
    id: "lab-ald", name: "나노박막 공정 연구실", dept: "신소재공학과", pi: "정민수",
    email: "minsu.jung@kaist.ac.kr", sectors: ["materials", "semicon"], concepts: ["ald", "thin_film", "power_semi", "gan", "thermal"],
    trl: 6, summary: "원자층증착(ALD) 기반 초박막·계면 공정과 전력반도체용 절연막, 방열 박막을 연구합니다.",
    patents: [
      { no: "10-2440192", kind: "등록", title: "고종횡비 구조의 원자층증착 균일도 향상 방법" },
      { no: "10-2023-0141209", kind: "등록", title: "GaN 전력소자용 계면 보호막 형성방법" },
      { no: "10-2025-0031778", kind: "출원", title: "고압 수소 어닐링을 이용한 결정 결함 치유 방법" }
    ],
    projects: [
      { name: "차세대 전력반도체 공정·소재 국산화", funder: "산업통상자원부", period: "2022.09~2026.08", code: "2022-PS-0119" },
      { name: "반도체 박막 열특성 계측 표준화", funder: "한국표준과학연구원", period: "2024.01~2025.12", code: "KRISS-24-07" }
    ],
    techs: [
      { name: "고압 수소 어닐링 결함 치유 공정", trl: 6, mode: "기술이전(라이선싱)", note: "양산 설비 적용 시험" },
      { name: "전력반도체용 초박막 절연 코팅", trl: 5, mode: "공동연구·실시권", note: "유사 환경 검증" }
    ]
  },
  {
    id: "lab-solid-state", name: "차세대 전지 소재 연구실", dept: "신소재공학과", pi: "김도현",
    email: "dohyun.kim@kaist.ac.kr", sectors: ["battery", "materials"], concepts: ["solid_state", "electrolyte", "cathode", "dry_electrode", "silicon_anode"],
    trl: 5, summary: "황화물계 고체전해질 합성과 계면 개질, 건식 전극 공정 기반 전고체 셀 설계를 연구합니다.",
    patents: [
      { no: "10-2024-0019931", kind: "출원", title: "황화물계 고체전해질의 이온전도도 향상 조성물" },
      { no: "10-2381770", kind: "등록", title: "전고체 전지 양극-전해질 계면 개질 방법" },
      { no: "10-2025-0004420", kind: "출원", title: "건식 전극 제조용 바인더 섬유화 장치" },
      { no: "10-2426615", kind: "등록", title: "리튬 금속 음극 보호막 형성용 조성물" }
    ],
    projects: [
      { name: "전고체 전지 상용화 선도 기술개발", funder: "산업통상자원부", period: "2023.04~2027.03", code: "2023-BT-0402" },
      { name: "건식 전극 공정 저변 확대 연구", funder: "한국연구재단", period: "2024.06~2026.05", code: "NRF-2024-1180" }
    ],
    techs: [
      { name: "황화물 고체전해질 대량합성 공정", trl: 5, mode: "기술이전(라이선싱)", note: "kg급 배치 검증" },
      { name: "전고체 계면 개질·건식 전극 패키지", trl: 4, mode: "공동연구", note: "파우치 셀 시작품" }
    ]
  },
  {
    id: "lab-si-anode", name: "에너지 저장 소재 연구실", dept: "생명화학공학과", pi: "오세라",
    email: "sera.oh@kaist.ac.kr", sectors: ["battery", "materials"], concepts: ["silicon_anode", "recycling", "cathode", "composite", "bms"],
    trl: 4, summary: "실리콘-탄소 복합 음극재 설계와 폐배터리 유가금속 회수, 전극 슬러리 공정을 연구합니다.",
    patents: [
      { no: "10-2023-0163320", kind: "등록", title: "실리콘-그래핀 복합 음극재 및 제조방법" },
      { no: "10-2025-0011887", kind: "출원", title: "폐배터리 슬래그로부터 리튬 선택 회수 방법" },
      { no: "10-2420099", kind: "등록", title: "팽창 억제층을 갖는 실리콘 음극 입자" }
    ],
    projects: [
      { name: "고에너지밀도 음극 소재 개발", funder: "한국연구재단", period: "2024.03~2027.02", code: "NRF-2024-0331" },
      { name: "폐배터리 자원순환 공정 실증", funder: "환경부", period: "2025.01~2027.12", code: "ME-25-0642" }
    ],
    techs: [
      { name: "실리콘-탄소 복합 음극재 조성·코팅 기술", trl: 4, mode: "기술이전(라이선싱)", note: "실험실 셀 검증" },
      { name: "폐배터리 리튬 선택 회수 공정", trl: 4, mode: "공동연구·JV", note: "파일럿 설계 진행" }
    ]
  },
  {
    id: "lab-battery-ai", name: "지능형 배터리 시스템 연구실", dept: "기계공학과", pi: "강태윤",
    email: "taeyun.kang@kaist.ac.kr", sectors: ["battery", "ai"], concepts: ["bms", "mlops", "edge_ai", "thermal", "computer_vision"],
    trl: 6, summary: "열폭주 조기 감지, 수명 예측, 충방전 최적화를 위한 배터리 AI·센서 융합 연구를 수행합니다.",
    patents: [
      { no: "10-2431877", kind: "등록", title: "열폭주 조기감지용 다채널 임피던스 측정 장치" },
      { no: "10-2024-0098441", kind: "출원", title: "딥러닝 기반 배터리 수명 예측 방법 및 시스템" },
      { no: "10-2025-0029900", kind: "출원", title: "충방전 프로파일 실시간 최적화 제어방법" }
    ],
    projects: [
      { name: "ESS 안전성 예측 AI 플랫폼 개발", funder: "산업통상자원부", period: "2023.09~2026.08", code: "2023-ESS-0711" },
      { name: "전기차 배터리 디지털트윈", funder: "현대자동차 산학협력", period: "2024.05~2026.04", code: "HY-24-0192" }
    ],
    techs: [
      { name: "열폭주 조기감지 BMS 알고리즘·모듈", trl: 6, mode: "기술이전(라이선싱)", note: "실차 장착 시험" },
      { name: "배터리 수명예측 디지털트윈", trl: 5, mode: "공동연구", note: "클라우드 검증" }
    ]
  },
  {
    id: "lab-adc", name: "항체공학·ADC 연구실", dept: "생명과학과", pi: "서지원",
    email: "jiwon.seo@kaist.ac.kr", sectors: ["bio"], concepts: ["adc", "antibody", "biomarker", "cdmo"],
    trl: 4, summary: "부위특이적 접합 ADC 링커·페이로드 설계와 이중항체, 동반진단 바이오마커를 연구합니다.",
    patents: [
      { no: "10-2024-0044771", kind: "출원", title: "부위특이적 접합을 위한 ADC 링커 조성물" },
      { no: "10-2398220", kind: "등록", title: "HER2 표적 이중항체 및 이의 용도" },
      { no: "10-2025-0010021", kind: "출원", title: "ADC 반응성 예측용 바이오마커 패널" }
    ],
    projects: [
      { name: "차세대 ADC 원천기술 개발", funder: "과학기술정보통신부", period: "2024.01~2027.12", code: "NRF-2024-0071" },
      { name: "이중항체 기반 고형암 치료제 개발", funder: "보건복지부", period: "2023.07~2026.06", code: "HI23C-0412" }
    ],
    techs: [
      { name: "부위특이적 ADC 접합 플랫폼", trl: 4, mode: "기술이전(라이선싱)", note: "전임상 후보 도출" },
      { name: "HER2 표적 이중항체", trl: 4, mode: "공동연구·JV", note: "전임상 효능 확인" }
    ]
  },
  {
    id: "lab-mrna", name: "RNA 치료제 연구실", dept: "의과학대학원", pi: "윤하늘",
    email: "haneul.yoon@kaist.ac.kr", sectors: ["bio"], concepts: ["mrna", "cdmo", "cell_therapy", "biomarker"],
    trl: 4, summary: "LNP 전달체 설계와 mRNA 안정성 향상, 세포치료제 공정개발을 연구합니다.",
    patents: [
      { no: "10-2023-0190014", kind: "등록", title: "이온화 지질 기반 mRNA 전달용 나노입자" },
      { no: "10-2025-0034410", kind: "출원", title: "CAR-T 세포 배양 자동화 공정" },
      { no: "10-2429981", kind: "등록", title: "mRNA 5' UTR 안정화 서열 및 용도" }
    ],
    projects: [
      { name: "차세대 mRNA 백신 플랫폼 구축", funder: "질병관리청", period: "2024.02~2027.01", code: "KDCA-24-013" },
      { name: "고형암 CAR-T 공정 최적화", funder: "한국연구재단", period: "2025.03~2028.02", code: "NRF-2025-0222" }
    ],
    techs: [
      { name: "LNP 전달체 설계·제조 기술", trl: 4, mode: "기술이전(라이선싱)", note: "동물 모델 검증" },
      { name: "CAR-T 배양 자동화 공정", trl: 3, mode: "공동연구", note: "실험실 공정 확립" }
    ]
  },
  {
    id: "lab-rlt", name: "방사성의약품 연구실", dept: "원자력및양자공학과", pi: "조현우",
    email: "hyunwoo.cho@kaist.ac.kr", sectors: ["bio", "energy"], concepts: ["radiopharm", "biomarker", "cdmo", "quantum_sensor"],
    trl: 5, summary: "액티늄·루테튬 표지 화학과 표적 리간드 설계, 동위원소 생산·품질관리를 연구합니다.",
    patents: [
      { no: "10-2024-0028810", kind: "출원", title: "액티늄-225 표지용 킬레이터 및 표지방법" },
      { no: "10-2401726", kind: "등록", title: "PSMA 표적 방사성리간드 화합물" },
      { no: "10-2025-0017744", kind: "출원", title: "방사성 동위원소 자동 분배 장치" }
    ],
    projects: [
      { name: "방사성리간드치료제 원천기술 개발", funder: "과학기술정보통신부", period: "2023.05~2026.04", code: "NRF-2023-0912" },
      { name: "동위원소 공급망 국산화 기반구축", funder: "산업통상자원부", period: "2024.08~2027.07", code: "2024-RI-0021" }
    ],
    techs: [
      { name: "액티늄-225 표지 킬레이터 플랫폼", trl: 5, mode: "기술이전(라이선싱)", note: "전임상 검증" },
      { name: "PSMA 표적 리간드 후보물질", trl: 4, mode: "공동연구·JV", note: "후보 최적화" }
    ]
  },
  {
    id: "lab-humanoid", name: "휴머노이드 로보틱스 연구실", dept: "기계공학과", pi: "남기훈",
    email: "kihun.nam@kaist.ac.kr", sectors: ["robot"], concepts: ["humanoid", "locomotion", "manipulation", "tactile", "computer_vision"],
    trl: 5, summary: "이족보행 동역학 제어와 힘·촉각 기반 전신 매니퓰레이션, 강화학습 보행 정책을 연구합니다.",
    patents: [
      { no: "10-2450113", kind: "등록", title: "이족보행 로봇의 적응형 보행 궤적 생성방법" },
      { no: "10-2024-0066210", kind: "출원", title: "전신 매니퓰레이션을 위한 힘 분배 제어장치" },
      { no: "10-2025-0009982", kind: "출원", title: "다접점 촉각센서 어레이 및 캘리브레이션 방법" }
    ],
    projects: [
      { name: "휴머노이드 전신 제어 핵심기술 개발", funder: "산업통상자원부", period: "2024.04~2028.03", code: "2024-HR-0031" },
      { name: "강화학습 기반 보행 정책 연구", funder: "한국연구재단", period: "2023.09~2026.08", code: "NRF-2023-1550" }
    ],
    techs: [
      { name: "이족보행 동역학 제어기·보행 정책", trl: 5, mode: "기술이전(라이선싱)", note: "실물 로봇 보행 검증" },
      { name: "전신 매니퓰레이션 소프트웨어 스택", trl: 4, mode: "공동연구", note: "양팔 작업 시연" }
    ]
  },
  {
    id: "lab-cobot", name: "로봇 지능·조작 연구실", dept: "산업및시스템공학과", pi: "배수현",
    email: "suhyun.bae@kaist.ac.kr", sectors: ["robot", "ai"], concepts: ["manipulation", "cobot", "computer_vision", "tactile", "mlops"],
    trl: 6, summary: "3D 비전·힘제어 결합 조작 지능, 로봇 학습 데이터 파이프라인, 협동로봇 셀 자동화를 연구합니다.",
    patents: [
      { no: "10-2388440", kind: "등록", title: "비정형 물체 파지를 위한 6D 자세 추정방법" },
      { no: "10-2024-0112330", kind: "출원", title: "힘제어 기반 조립 작업 로봇 제어방법" },
      { no: "10-2025-0021101", kind: "출원", title: "로봇 학습용 시연 데이터 증강 시스템" }
    ],
    projects: [
      { name: "지능형 조작 로봇 실증", funder: "산업통상자원부", period: "2023.03~2026.02", code: "2023-RB-0180" },
      { name: "제조 공정 로봇 자동화 AI", funder: "중소벤처기업부", period: "2024.07~2026.06", code: "S-24-0921" }
    ],
    techs: [
      { name: "6D 자세 추정·파지 계획 소프트웨어", trl: 6, mode: "기술이전(라이선싱)", note: "공정 라인 적용" },
      { name: "힘제어 조립 자동화 셀", trl: 5, mode: "공동연구·JV", note: "시제품 셀 검증" }
    ]
  },
  {
    id: "lab-satcom", name: "위성통신·안테나 연구실", dept: "전기및전자공학부", pi: "문재현",
    email: "jaehyun.moon@kaist.ac.kr", sectors: ["space", "semicon"], concepts: ["leo_sat", "antenna", "payload", "sar", "thermal"],
    trl: 5, summary: "저궤도 위성 위상배열 안테나, 빔포밍 RF 회로, 광통신 탑재체와 SAR 영상처리를 연구합니다.",
    patents: [
      { no: "10-2436677", kind: "등록", title: "저궤도 위성용 광대역 위상배열 안테나 모듈" },
      { no: "10-2024-0055820", kind: "출원", title: "다중빔 형성을 위한 RF 빔포밍 집적회로" },
      { no: "10-2025-0003312", kind: "출원", title: "초소형위성 SAR 영상 보정 방법" }
    ],
    projects: [
      { name: "저궤도 위성통신 국산화 기술개발", funder: "과학기술정보통신부", period: "2023.06~2026.05", code: "NRF-2023-0731" },
      { name: "초소형위성 탑재체 실증", funder: "한국항공우주연구원", period: "2024.02~2026.12", code: "KARI-24-118" }
    ],
    techs: [
      { name: "위상배열 안테나 모듈 설계·제작 기술", trl: 5, mode: "기술이전(라이선싱)", note: "프로토타입 측정 완료" },
      { name: "SAR 영상 보정·활용 소프트웨어", trl: 5, mode: "공동연구", note: "위성 데이터 적용" }
    ]
  },
  {
    id: "lab-smr", name: "원자력 시스템·SMR 연구실", dept: "원자력및양자공학과", pi: "최영준",
    email: "youngjun.choi@kaist.ac.kr", sectors: ["energy"], concepts: ["smr", "hydrogen", "electrolysis", "fuel_cell", "ccs"],
    trl: 6, summary: "i-SMR 계통 설계·안전해석, 고온 수전해(SOEC) 연계 수소생산, 열수송 시스템을 연구합니다.",
    patents: [
      { no: "10-2412330", kind: "등록", title: "소형모듈원자로 일체형 증기발생기 열교환 구조" },
      { no: "10-2024-0081005", kind: "출원", title: "원자로 잔열 제거 수동 안전계통" },
      { no: "10-2025-0016650", kind: "출원", title: "고온 수전해 연계 수소생산 시스템" }
    ],
    projects: [
      { name: "i-SMR 계통 설계 고도화", funder: "한국원자력연구원", period: "2023.01~2026.12", code: "KAERI-23-207" },
      { name: "원전 연계 청정수소 생산", funder: "산업통상자원부", period: "2024.05~2027.04", code: "2024-H2-0044" }
    ],
    techs: [
      { name: "SMR 일체형 증기발생기 설계 패키지", trl: 6, mode: "기술이전(라이선싱)", note: "설계 인증 자료 보유" },
      { name: "원전 연계 SOEC 수소생산 통합설계", trl: 5, mode: "공동연구·JV", note: "시스템 시뮬레이션 검증" }
    ]
  },
  {
    id: "lab-hydrogen", name: "수소·전기화학 촉매 연구실", dept: "생명화학공학과", pi: "신유진",
    email: "yujin.shin@kaist.ac.kr", sectors: ["energy", "materials"], concepts: ["electrolysis", "ammonia", "fuel_cell", "ccs", "thin_film"],
    trl: 5, summary: "수전해·연료전지 촉매, 암모니아 합성·분해 촉매와 탄소포집 흡수제를 연구합니다.",
    patents: [
      { no: "10-2445510", kind: "등록", title: "알칼라인 수전해용 니켈계 복합 촉매" },
      { no: "10-2024-0103318", kind: "출원", title: "저온 암모니아 분해 촉매 및 수소 회수방법" },
      { no: "10-2025-0028817", kind: "출원", title: "직접공기포집용 고내구성 흡수제 조성물" }
    ],
    projects: [
      { name: "그린수소 생산 촉매 원천기술", funder: "한국연구재단", period: "2023.07~2026.06", code: "NRF-2023-1207" },
      { name: "블루암모니아 공정 국산화", funder: "산업통상자원부", period: "2024.09~2027.08", code: "2024-NH3-0012" }
    ],
    techs: [
      { name: "알칼라인 수전해 전극·촉매", trl: 5, mode: "기술이전(라이선싱)", note: "스택 장기운전 검증" },
      { name: "암모니아 분해 수소회수 촉매", trl: 4, mode: "공동연구", note: "반응기 검증" }
    ]
  },
  {
    id: "lab-quantum", name: "양자암호·보안 연구실", dept: "전기및전자공학부", pi: "임소라",
    email: "sora.lim@kaist.ac.kr", sectors: ["quantum", "ai"], concepts: ["qkd", "pqc", "quantum_computing", "quantum_sensor"],
    trl: 5, summary: "QKD 시스템·단일광자 검출기, PQC 소프트웨어 구현, 양자내성 전환 마이그레이션을 연구합니다.",
    patents: [
      { no: "10-2427788", kind: "등록", title: "고속 양자키분배 시스템 및 키 동기화 방법" },
      { no: "10-2024-0071002", kind: "출원", title: "양자내성암호 기반 경량 인증 프로토콜" },
      { no: "10-2025-0005540", kind: "출원", title: "단일광자 검출기 결맞음 보정 장치" }
    ],
    projects: [
      { name: "양자암호통신 네트워크 실증", funder: "과학기술정보통신부", period: "2023.04~2026.03", code: "NRF-2023-0344" },
      { name: "PQC 전환 기술 지원", funder: "한국인터넷진흥원", period: "2024.06~2026.05", code: "KISA-24-0217" }
    ],
    techs: [
      { name: "고속 QKD 시스템·키관리 소프트웨어", trl: 5, mode: "기술이전(라이선싱)", note: "구간 실증 완료" },
      { name: "경량 PQC 인증 모듈", trl: 5, mode: "공동연구·JV", note: "디바이스 탑재 검증" }
    ]
  },
  {
    id: "lab-quantum-sensor", name: "양자센서·나노광학 연구실", dept: "물리학과", pi: "홍재영",
    email: "jaeyoung.hong@kaist.ac.kr", sectors: ["quantum", "materials"], concepts: ["quantum_sensor", "metamaterial", "thin_film", "thermal"],
    trl: 3, summary: "다이아몬드 NV센터·원자시계 기반 양자측정과 메타물질 나노광학 소자를 연구합니다.",
    patents: [
      { no: "10-2024-0099222", kind: "출원", title: "NV센터 기반 나노자기장 이미징 장치" },
      { no: "10-2395001", kind: "등록", title: "가시광 메타물질 평판 렌즈 및 제조방법" },
      { no: "10-2025-0030090", kind: "출원", title: "초박막 열방사 메타표면 소자" }
    ],
    projects: [
      { name: "양자센서 원천기술 개발", funder: "한국연구재단", period: "2024.01~2027.12", code: "NRF-2024-0029" },
      { name: "나노광학 메타표면 응용", funder: "삼성미래기술육성재단", period: "2023.09~2026.08", code: "SRFC-23-0188" }
    ],
    techs: [
      { name: "NV센터 나노자기장 이미징 모듈", trl: 3, mode: "공동연구", note: "원리 검증 단계" },
      { name: "메타표면 평판 광학 소자", trl: 4, mode: "기술이전(라이선싱)", note: "웨이퍼 공정 검증" }
    ]
  }
];

const DISCLOSURE_TYPES = {
  facility: { label: "신규 시설투자", trlBand: [7, 9] },
  purpose:  { label: "사업목적 추가", trlBand: [5, 8] },
  rnd:      { label: "연구·기술 개발", trlBand: [3, 5] },
  equity:   { label: "타법인 출자·제휴", trlBand: [4, 7] }
};

const STAGE_BAND = {
  mass:    [7, 9],
  pilot:   [5, 7],
  explore: [3, 5]
};
