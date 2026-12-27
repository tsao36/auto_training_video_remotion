export const UNKNOWN_ENGLISH_ASSET_NAME = 'Custom object (English name not specified)';

const ENGLISH_NAME_BY_ID: Record<string, string> = {
  'little-detective': 'Little detective',
  engineer: 'Engineer / instructor',
  student: 'Student / learner',
  'engineering-lab-bg': 'Engineering laboratory background',
  'pc-laptop': 'Laptop computer (PC)',
  laptop: 'Laptop computer (PC)',
  'lab-table': 'Work desk / table',
  'router-ap': 'Wi-Fi router / access point',
  'wifi-router': 'Wi-Fi router / access point',
  'desk-monitor': 'Desktop monitor',
  'office-chair': 'Office chair',
  'packet-box': 'Data packet',
  'ble-advertising-packet': 'BLE advertising packet',
  'usb-dongle': 'USB dongle',
  'debug-board': 'Debug circuit board',
  oscilloscope: 'Oscilloscope',
  'network-switch': 'Network switch',
  smartphone: 'Smartphone',
  'desk-lamp': 'Desk lamp',
  notebook: 'Notebook',
};

const ROLE_PATTERNS: Array<[RegExp, string]> = [
  [/攻擊者|入侵者|駭客|黑帽/, 'Attacker / hacker'],
  [/防禦者|守護者|資安人員/, 'Defender / security specialist'],
  [/受害者/, 'Victim'],
  [/惡意使用者/, 'Malicious user'],
  [/開發者|程式設計師|軟體工程師/, 'Software developer'],
  [/工程師/, 'Engineer'],
  [/技術員|技師/, 'Technician'],
  [/維運人員|系統管理員|管理員/, 'System administrator / operator'],
  [/老師|講師|教師|主持人/, 'Instructor'],
  [/研究員|研究人員/, 'Researcher'],
  [/科學家/, 'Scientist'],
  [/小偵探|偵探/, 'Little detective'],
  [/小學生|學生|學習者/, 'Student'],
  [/使用者|使用人/, 'User'],
  [/客戶|顧客/, 'Customer'],
  [/員工|同事/, 'Employee / colleague'],
  [/經理|主管/, 'Manager'],
  [/醫師|醫生|護士/, 'Medical professional'],
  [/玩家/, 'Gamer'],
  [/觀眾/, 'Audience member'],
  [/成人/, 'Adult'],
  [/兒童|小孩|孩子/, 'Child'],
];

const PERSON_NAMES: Array<[string, string]> = [
  ['小林', 'Kobayashi'], ['田中', 'Tanaka'], ['佐藤', 'Sato'], ['鈴木', 'Suzuki'],
  ['山田', 'Yamada'], ['陳', 'Chen'], ['林', 'Lin'], ['王', 'Wang'], ['李', 'Lee'],
  ['張', 'Chang'], ['黃', 'Huang'], ['劉', 'Liu'], ['吳', 'Wu'], ['楊', 'Yang'],
  ['蔡', 'Tsai'], ['許', 'Hsu'], ['周', 'Chou'], ['趙', 'Chao'],
];

const SEMANTIC_PATTERNS: Array<[RegExp, string]> = [
  [/手[錶表]|腕錶|wristwatch|watch/i, 'Wristwatch'],
  [/終端機|命令列|命令行|控制台|終端|terminal|command.line|console|cli/i, 'Computer terminal / command console'],
  [/滑鼠|mouse/i, 'Computer mouse'],
  [/鍵盤|keyboard/i, 'Keyboard'],
  [/筆電|筆記型電腦|laptop/i, 'Laptop computer (PC)'],
  [/桌上型電腦|桌機|desktop computer/i, 'Desktop computer'],
  [/手機|行動電話|smartphone/i, 'Smartphone'],
  [/平板|tablet/i, 'Tablet computer'],
  [/螢幕|monitor|display/i, 'Desktop monitor'],
  [/路由器|無線基地台|access point|router/i, 'Wi-Fi router / access point'],
  [/交換器|network switch/i, 'Network switch'],
  [/集線器|network hub/i, 'Network hub'],
  [/伺服器|server/i, 'Server'],
  [/usb.*接收|usb.*dongle|usb 裝置|dongle/i, 'USB dongle'],
  [/主機板|電路板|除錯板|circuit board|debug board/i, 'Debug circuit board'],
  [/晶片|晶片組|chipset|chip/i, 'Integrated circuit chip'],
  [/天線|antenna/i, 'Antenna'],
  [/示波器|oscilloscope|scope/i, 'Oscilloscope'],
  [/電源供應器|power supply/i, 'Power supply'],
  [/萬用電表|multimeter/i, 'Digital multimeter'],
  [/烙鐵|soldering iron/i, 'Soldering iron'],
  [/電纜|纜線|線材|cable/i, 'Cable'],
  [/接頭|連接器|connector/i, 'Connector'],
  [/擴充塢|dock(?:ing station)?/i, 'Docking station'],
  [/電池|battery/i, 'Battery'],
  [/封包|packet/i, 'Data packet'],
  [/耳機|headphone/i, 'Headphones'],
  [/喇叭|speaker/i, 'Speaker'],
  [/麥克風|microphone/i, 'Microphone'],
  [/相機|camera/i, 'Camera'],
  [/印表機|printer/i, 'Printer'],
  [/掃描器|scanner/i, 'Scanner'],
  [/檯燈|desk lamp|lamp/i, 'Desk lamp'],
  [/辦公椅|椅子|chair/i, 'Office chair'],
  [/實驗桌|工作桌|桌面|桌子|table|desk/i, 'Work desk / table'],
  [/筆記本|notebook|journal/i, 'Notebook'],
  [/螺絲起子|screwdriver/i, 'Screwdriver'],
  [/工程.*實驗室|engineering.*lab/i, 'Engineering laboratory'],
  [/實驗室|laboratory|lab/i, 'Laboratory background'],
  [/辦公室|office/i, 'Office background'],
  [/教室|classroom/i, 'Classroom background'],
  [/工作坊|workshop/i, 'Workshop background'],
  [/會議室|conference room/i, 'Conference room background'],
];

function stripGeneratedSuffix(value: string): string {
  return value.replace(/\s*(AI\s*素材|generated\s*asset)\s*$/i, '').trim();
}

export function inferAssetEnglishName(
  name: string,
  options: { id?: string; storedEnglishName?: string; category?: 'character' | 'item' | 'background' | 'other' } = {},
): string {
  const stored = options.storedEnglishName?.trim();
  if (stored && stored !== UNKNOWN_ENGLISH_ASSET_NAME && /[A-Za-z]/.test(stored)) return stored;
  if (options.id && ENGLISH_NAME_BY_ID[options.id]) return ENGLISH_NAME_BY_ID[options.id];

  const semanticName = stripGeneratedSuffix(name);
  const role = ROLE_PATTERNS.find(([pattern]) => pattern.test(semanticName))?.[1];
  if (role) {
    const surname = PERSON_NAMES.find(([chinese]) => semanticName.includes(chinese))?.[1];
    return surname ? `${role} ${surname}` : role;
  }

  const semanticMatch = SEMANTIC_PATTERNS.find(([pattern]) => pattern.test(semanticName));
  if (semanticMatch) return semanticMatch[1];
  if (/[A-Za-z]/.test(semanticName)) return semanticName;
  if (options.category === 'character') return `Character: ${semanticName}`;
  if (options.category === 'background') return `Scene background: ${semanticName}`;
  if (options.category === 'item' || options.category === 'other') return `Scene object: ${semanticName}`;
  return UNKNOWN_ENGLISH_ASSET_NAME;
}

export function englishNameForCatalogId(id?: string): string | undefined {
  return id ? ENGLISH_NAME_BY_ID[id] : undefined;
}
