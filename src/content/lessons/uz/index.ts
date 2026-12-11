import type { LessonText } from '../types';

const SOURCES = [
  'Wikipedia: Robot-sumo — en.wikipedia.org/wiki/Robot-sumo',
  'Robot Room: Illustrated Guide to American Robot Sumo — robotroom.com/SumoRules.html',
  'RoboGames: Unified Sumo Robot Rules — robogames.net/rules/all-sumo.php',
];

const l1: LessonText = {
  title: 'Robot-sumo nima?',
  summary: "Sport qanday paydo bo'lgan, g'alaba qanday aniqlanadi va nega og'ir robot kuchliroq itaradi.",
  theory: [
    { t: 'p', text: "Robot-sumo — ikki robot dumaloq maydonda (dohyoda) bir-birini tashqariga itarib chiqarishga harakat qiladigan musobaqa. Ringdan birinchi bo'lib chiqqan robot raundni yutqazadi. Qoidasi sodda, lekin g'alaba uchun mexanika, elektronika va dasturlashni birga tushunish kerak." },
    { t: 'h', text: 'Qisqa tarix' },
    { t: 'p', text: "G'oya Yaponiyada, FUJISOFT kompaniyasi asoschisi Xirosi Nozavaga tegishli. 1989-yilda 33 ishtirokchi bilan sinov turniri, 1990-yilda esa birinchi rasmiy Butun Yaponiya robot-sumo turniri o'tkazilgan. Bugun bu sport dunyo bo'ylab maktab va universitetlarda o'ynaladi." },
    { t: 'h', text: 'Ikki tur: avtonom va radio boshqaruvli' },
    { t: 'ul', items: [
      "Avtonom robot — start berilgach, unga hech kim tegmaydi. U sensorlari orqali raqibni va ring chegarasini o'zi topadi, qarorni dastur qabul qiladi.",
      "Radio boshqaruvli (RC) robot — uni operator pult orqali boshqaradi.",
      "SumoArena'da siz avtonom robot yasaysiz: robotning «miyasi»ni o'zingiz dasturlaysiz.",
    ] },
    { t: 'h', text: "G'alaba qanday aniqlanadi" },
    { t: 'ul', items: [
      "Raqibini ringdan chiqargan robot 1 Yuko ochko oladi.",
      "Jang odatda 3 raundgacha davom etadi; 2 Yuko to'plagan robot g'olib.",
      "Har bir raund ko'pi bilan 3 daqiqa.",
    ] },
    { t: 'h', text: 'Asosiy fizika: ishqalanish' },
    { t: 'p', text: "Robot g'ildiraklari yerni orqaga «itaradi», yer esa robotni oldinga suradi. Bu kuch ishqalanish bilan cheklangan: F = μ · N. Bu yerda μ — shinaning ishqalanish koeffitsiyenti, N — g'ildiraklarni yerga bosib turgan kuch (robot og'irligi). Shuning uchun og'irroq robot va yaxshiroq shina kuchliroq itaradi — motor qanchalik kuchli bo'lmasin, bu chegaradan o'tib bo'lmaydi: g'ildirak shunchaki sirpanadi." },
    { t: 'note', text: "Qoidalar va raqamlar musobaqadan musobaqaga farq qiladi. Bu darslarda eng keng tarqalgan qiymatlar berilgan; o'z musobaqangiz reglamentini albatta o'qing." },
  ],
  vizIntro: "Ikki robot peshonama-peshona itarishmoqda. Massa va shina ishqalanishini o'zgartirib, kim yutishini kuzating.",
  viz: {
    red: 'Qizil robot',
    white: 'Oq robot',
    mass: 'Massa',
    mu: 'Ishqalanish (μ)',
    force: 'Itarish kuchi',
    redWins: 'Qizil robot kuchliroq: u raqibini itarib boradi',
    whiteWins: 'Oq robot kuchliroq: u raqibini itarib boradi',
    equal: 'Kuchlar teng: hech kim joyidan siljimaydi',
    formula: 'F = μ · m · g',
  },
  codeIntro: "Haqiqiy robotda eng birinchi dastur — motorlarni tekshirish. Arduino Nano va TB6612FNG drayveri uchun namuna:",
  code: `// Motor drayveri (TB6612FNG) pinlari
const int PWMA = 5;   // chap motor tezligi (PWM)
const int AIN1 = 7;   // chap motor yo'nalishi
const int AIN2 = 8;
const int PWMB = 6;   // o'ng motor tezligi (PWM)
const int BIN1 = 9;   // o'ng motor yo'nalishi
const int BIN2 = 10;

// Tezlik: -255 (to'liq orqaga) ... 255 (to'liq oldinga)
void motor(int pwm, int in1, int in2, int speed) {
  digitalWrite(in1, speed >= 0 ? HIGH : LOW);
  digitalWrite(in2, speed >= 0 ? LOW : HIGH);
  analogWrite(pwm, abs(speed));
}

void drive(int left, int right) {
  motor(PWMA, AIN1, AIN2, left);
  motor(PWMB, BIN1, BIN2, right);
}

void setup() {
  for (int pin = 5; pin <= 10; pin++) pinMode(pin, OUTPUT);
  delay(5000);        // start signalidan keyin 5 soniya kutish
}

void loop() {
  drive(200, 200);    // oldinga
  delay(500);
  drive(0, 0);        // to'xtash
  delay(1000);
}`,
  quiz: [
    { q: 'Robot-sumoda raund qachon tugaydi?', options: ['Robot raqibiga birinchi tekkanda', 'Robotlardan biri ringdan tashqariga chiqqanda', 'Robot batareyasi tugaganda', 'Hakam hushtak chalganda'], explain: "Ringdan birinchi chiqqan (tashqariga tekkan) robot raundni yutqazadi." },
    { q: "Jangda g'olib bo'lish uchun odatda nechta Yuko kerak?", options: ['1', '3', '2', '5'], explain: "Uch raundgacha o'ynaladi, 2 Yuko to'plagan robot g'olib." },
    { q: 'Avtonom robot nima?', options: ["Start berilgach o'zi qaror qabul qiladigan robot", 'Pult bilan boshqariladigan robot', 'Faqat to\'g\'ri yuradigan robot', 'Batareyasiz ishlaydigan robot'], explain: "Avtonom robotga jang paytida hech kim tegmaydi: hammasini dastur hal qiladi." },
    { q: "Itarish kuchining chegarasini qaysi formula ko'rsatadi?", options: ['F = m · a', 'F = U · I', 'F = m / μ', 'F = μ · N'], explain: "Tortishish ishqalanish bilan cheklangan: μ — koeffitsiyent, N — yerga bosuvchi kuch." },
    { q: "Ikki robotning motorlari bir xil, lekin biri ikki baravar og'ir. Kim kuchliroq itaradi?", options: ['Yengili, chunki u tezroq', "Og'iri, chunki uning g'ildiraklari yerga kuchliroq bosiladi", 'Ikkalasi teng', 'Aniqlab bo\'lmaydi'], explain: "N kattaroq bo'lsa, μ · N ham katta: g'ildiraklar sirpanmasdan ko'proq kuch uzatadi." },
  ],
  practiceTitle: 'Birinchi jangni tomosha qiling',
  practiceText: "Arenaga o'ting va oson botga qarshi bitta jang o'tkazing. Robotingiz allaqachon tayyor dastur bilan keladi. Robotlar raqibni qanday qidirishi va chegarada qanday to'xtashiga e'tibor bering.",
  sources: SOURCES,
};

const l2: LessonText = {
  title: 'Sinflar va dohyo',
  summary: "Mega, Mini, Micro va Nano sinflari, ring o'lchamlari va start tartibi.",
  theory: [
    { t: 'p', text: "Robotlar o'lcham va og'irlik bo'yicha sinflarga bo'linadi. Qoidalarning mohiyati bitta: robot start paytida belgilangan kvadratga sig'ishi va tarozida chegaradan oshmasligi kerak." },
    { t: 'table', head: ['Sinf', "O'lcham (eni × bo'yi)", 'Balandlik', "Og'irlik", 'Dohyo diametri'], rows: [
      ['Mega (3 kg)', '20 × 20 sm', 'cheklanmagan', '3 kg', '154 sm'],
      ['Mini', '10 × 10 sm', 'cheklanmagan', '500 g', '77 sm'],
      ['Micro', '5 × 5 sm', '5 sm', '100 g', '38,5 sm'],
      ['Nano', '2,5 × 2,5 sm', '2,5 sm', '25 g', '19,25 sm'],
    ] },
    { t: 'note', text: "Farqlar bor: masalan, ba'zi manbalarda Nano sinfi uchun 50 g ko'rsatilgan, balandlik cheklovlari ham turlicha. Start berilgandan keyin robot «ochilishi» (kattalashishi) odatda ruxsat etiladi." },
    { t: 'h', text: 'Dohyo (ring)' },
    { t: 'ul', items: [
      "Sirti qora, chetida oq chegara chizig'i bor. Chiziq ringning bir qismi hisoblanadi.",
      "Mega: balandligi 5 sm, chegara eni 5 sm, ustki qismi po'lat. Mini: balandligi 2,5 sm, chegara 2,5 sm, odatda yog'och.",
      "O'rtada ikkita jigarrang start chizig'i (shikiri-sen) bor: robotlar ularning ortiga qo'yiladi.",
      "Micro va Nano dohyolari Mini'nikining aynan kichraytirilgan nusxasi.",
    ] },
    { t: 'h', text: 'Start tartibi' },
    { t: 'p', text: "An'anaviy qoidada operator tugmani bosadi va robot 5 soniya umuman qimirlamasligi kerak. Erta qo'zg'alish — ogohlantirish; ikkinchi ogohlantirish raundni boy berish degani. Hozirgi ko'p musobaqalarda esa hakam pultidan ishlaydigan start-modul ishlatiladi: signal kelishi bilan robot darhol boshlaydi. Qaysi usul qo'llanishi reglamentda yoziladi." },
    { t: 'h', text: 'Magnit va boshqa cheklovlar' },
    { t: 'ul', items: [
      "Po'lat dohyoli Mega sinfida magnit keng qo'llanadi. Yog'och dohyoda magnit foydasiz, ko'p musobaqalarda esa kichik sinflarda taqiqlangan.",
      "Yopishqoq shinalar, yelim, raqib sensorini «ko'r qiladigan» qurilmalar, dohyoni shikastlash odatda taqiqlanadi.",
      "So'rish (vakuum) qurilmalari bo'yicha qoida musobaqaga bog'liq.",
    ] },
  ],
  vizIntro: "Sinfni tanlang: robot va dohyo bir xil masshtabda chiziladi.",
  viz: {
    robot: 'Robot',
    dohyo: 'Dohyo',
    border: 'Chegara eni',
    height: 'Dohyo balandligi',
    mass: "Og'irlik chegarasi",
    ratio: 'Dohyo robotdan necha marta keng',
    times: 'marta',
    unlimited: 'cheklanmagan',
    robotHeight: 'Robot balandligi',
  },
  codeIntro: "5 soniyalik kutishni delay() bilan emas, millis() bilan yozish to'g'riroq: kutish paytida ham sensorlarni o'qish mumkin.",
  code: `const int START_BUTTON = 2;      // start tugmasi (GND ga ulanadi)
const unsigned long WAIT_MS = 5000;

bool started = false;
unsigned long pressedAt = 0;

void setup() {
  pinMode(START_BUTTON, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  // 1) Tugma bosilishini kutamiz
  if (pressedAt == 0) {
    if (digitalRead(START_BUTTON) == LOW) pressedAt = millis();
    return;
  }

  // 2) 5 soniya davomida robot qimirlamaydi, LED miltillaydi
  if (!started) {
    digitalWrite(LED_BUILTIN, (millis() / 250) % 2);
    if (millis() - pressedAt >= WAIT_MS) started = true;
    return;
  }

  // 3) Jang boshlandi: shu yerdan asosiy algoritm ishlaydi
  fight();
}

void fight() {
  // qidirish, hujum, chegaradan qochish ...
}`,
  quiz: [
    { q: "Mini sumo robotining og'irlik chegarasi qancha?", options: ['100 g', '3 kg', '500 g', '1 kg'], explain: 'Mini sinfi: 10 × 10 sm va 500 g.' },
    { q: 'Mega sinfi dohyosining diametri qancha?', options: ['154 sm', '77 sm', '100 sm', '200 sm'], explain: 'Mega (3 kg) dohyosi 154 sm; Mini dohyosi roppa-rosa ikki baravar kichik — 77 sm.' },
    { q: "Oq chegara chizig'i nimaga tegishli?", options: ['Ringdan tashqariga', 'Ringning ichki qismiga', 'Hech qayerga', 'Faqat hakamga'], explain: "Chiziq ringning bir qismi: robot uning ustida tursa, hali yutqazmagan." },
    { q: "An'anaviy qoidada start tugmasi bosilgach robot nima qiladi?", options: ['Darhol hujum qiladi', 'Orqaga yuradi', 'Bir marta aylanadi', '5 soniya qimirlamay turadi'], explain: "5 soniya kutish — operator ringdan uzoqlashishi uchun. Start-modulli musobaqalarda bu boshqacha." },
    { q: 'Nega magnit asosan Mega sinfida ishlatiladi?', options: ["Chunki Mega dohyosining usti po'lat", "Chunki Mega robotlari yengil", 'Chunki magnit faqat katta robotga sig\'adi', 'Chunki kichik sinflarda motor yo\'q'], explain: "Magnit faqat po'lat sirtga tortiladi va robotni yerga bosib, tortishishni oshiradi." },
  ],
  practiceTitle: "Robotni og'irlik chegarasiga yaqinlashtiring",
  practiceText: "Garajda Mini robotingizni oching. «Yuk va magnit» bo'limida qo'shimcha yuk qo'shib, massani kamida 450 g ga yetkazing — lekin 500 g dan oshirmang va robot qoidalarga mos bo'lib qolsin. Keyin saqlang.",
  sources: SOURCES,
};

const l3: LessonText = {
  title: 'Robot nimalardan iborat',
  summary: "Shassi, motor, g'ildirak, pichoq, batareya, drayver va kontroller — har biri nima uchun kerak.",
  theory: [
    { t: 'p', text: "Sumo roboti — kichik, lekin to'liq muhandislik tizimi. Har bir gramm va har bir millimetr hisobda, shuning uchun detallarni tanlash doim murosa: tezlikmi yoki kuch, yengillikmi yoki mustahkamlik." },
    { t: 'h', text: 'Mexanika' },
    { t: 'ul', items: [
      "Shassi — hamma narsa mahkamlanadigan asos. Plastik (3D-bosma) yengil va arzon, alyuminiy va po'lat mustahkam hamda og'irlik markazini pasaytiradi.",
      "Motorlar — reduktorli DC motorlar. Reduktor soni katta (100:1) bo'lsa moment katta, tezlik past; kichik (30:1) bo'lsa aksincha.",
      "G'ildirak va shinalar — itarish kuchi shu yerda tug'iladi. Silikon shina rezinadan yaxshiroq «tishlaydi» (μ katta).",
      "Pichoq (blade) — oldingi qiya plastina. Uchi yerga tegib turadi va raqib tagiga kirib, uning g'ildiraklarini yerdan uzadi.",
    ] },
    { t: 'h', text: 'Elektronika' },
    { t: 'ul', items: [
      "Mikrokontroller (Arduino Nano, STM32, ESP32) — robotning miyasi: sensorlarni o'qiydi va motorlarga buyruq beradi.",
      "Motor drayveri (TB6612FNG, DRV8833) — kontrollerning kuchsiz signalini motor uchun katta tokka aylantiradi. Drayver toki yetmasa, motor to'liq kuchini bera olmaydi.",
      "LiPo batareya — yengil va kuchli. 2S = 7,4 V, 3S = 11,1 V. «C» soni batareya qancha tok bera olishini bildiradi.",
      "Start-modul — hakam pultidan start/stop signalini qabul qiladigan kichik plata.",
    ] },
    { t: 'note', text: "LiPo xavfsizligi: batareyani teshmang va qisqa tutashtirmang, bitta bankani 3,0 V dan pastga tushirmang, faqat balansli zaryadlovchida va nazorat ostida zaryadlang, shishgan batareyani ishlatmang." },
    { t: 'h', text: "Og'irlik markazi" },
    { t: 'p', text: "Og'irlik markazi (OM) qanchalik past bo'lsa, robot shunchalik qiyin ag'dariladi. OM yetaklovchi g'ildiraklar o'qiga yaqin bo'lsa, og'irlikning ko'p qismi g'ildiraklarga tushadi va tortishish ortadi. Lekin old qism juda yengil bo'lib qolsa, pichoq yerdan ko'tariladi va raqib tagingizga kiradi." },
  ],
  vizIntro: "Detal ustiga bosing — u nima vazifa bajarishini ko'rasiz.",
  viz: {
    chassis: "Shassi — robotning asosi. Barcha detallar shunga mahkamlanadi; materiali og'irlik va mustahkamlikni belgilaydi.",
    motor: "Motor — reduktorli DC motor g'ildirakni aylantiradi. Reduktor tezlikni momentga almashtiradi.",
    wheel: "G'ildirak — shinaning ishqalanishi itarish kuchining chegarasini belgilaydi.",
    blade: "Pichoq — raqib tagiga kirib, uning g'ildiraklarini yerdan uzadi.",
    battery: "Batareya — LiPo akkumulyator. Og'ir detal, shuning uchun uning joyi og'irlik markaziga kuchli ta'sir qiladi.",
    controller: "Mikrokontroller — dasturni bajaradi: sensorlarni o'qiydi, motorlarga buyruq beradi.",
    driver: "Motor drayveri — kontroller signalini motor uchun kuchli tokka aylantiradi.",
    distance: "Masofa sensori — raqibni «ko'radi» va unga bo'lgan masofani o'lchaydi.",
    line: "Chiziq sensori — pastga qarab, oq chegara chizig'ini sezadi.",
    hint: 'Detalni tanlang',
    names_chassis: 'Shassi',
    names_motor: 'Motor',
    names_wheel: "G'ildirak",
    names_blade: 'Pichoq',
    names_battery: 'Batareya',
    names_controller: 'Kontroller',
    names_driver: 'Drayver',
    names_distance: 'Masofa sensori',
    names_line: 'Chiziq sensori',
  },
  codeIntro: "Batareya kuchlanishini kuzatish — LiPo'ni asrashning eng oddiy usuli. Kuchlanish bo'luvchi (10 kΩ + 4,7 kΩ) orqali A0 piniga ulanadi:",
  code: `const int BATTERY_PIN = A0;
const float R1 = 10000.0;        // batareya (+) va A0 orasida
const float R2 = 4700.0;         // A0 va GND orasida
const float LOW_VOLTAGE = 6.4;   // 2S LiPo: har bankaga 3,2 V

float batteryVoltage() {
  int raw = analogRead(BATTERY_PIN);            // 0..1023
  float pinVoltage = raw * 5.0 / 1023.0;        // A0 dagi kuchlanish
  return pinVoltage * (R1 + R2) / R2;           // batareyadagi kuchlanish
}

void setup() {
  Serial.begin(9600);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  float v = batteryVoltage();
  Serial.println(v);

  if (v < LOW_VOLTAGE) {
    // Batareya o'tirib qoldi: motorlarni o'chirib, LED bilan ogohlantiramiz
    digitalWrite(LED_BUILTIN, (millis() / 100) % 2);
  }
  delay(200);
}`,
  quiz: [
    { q: 'Motor drayveri nima uchun kerak?', options: ["Kontroller signalini motor uchun katta tokka aylantirish uchun", 'Batareyani zaryadlash uchun', 'Raqibni ko\'rish uchun', 'Robotni og\'irlashtirish uchun'], explain: "Mikrokontroller pini bir necha milliamper beradi, motorga esa amperlar kerak." },
    { q: 'Reduktor nisbati 100:1 bo\'lgan motor 30:1 ga nisbatan qanday?', options: ['Tezroq va kuchsizroq', 'Bir xil', 'Yengilroq', 'Sekinroq, lekin momenti katta'], explain: "Reduktor tezlikni momentga almashtiradi." },
    { q: "Og'irlik markazi past bo'lsa nima bo'ladi?", options: ['Robot tezroq yuradi', "Robotni ag'darish qiyinlashadi", 'Batareya uzoqroq yetadi', 'Sensorlar aniqroq ishlaydi'], explain: "Past og'irlik markazi — barqarorlik." },
    { q: '2S LiPo batareyaning nominal kuchlanishi qancha?', options: ['3,7 V', '11,1 V', '7,4 V', '5 V'], explain: "Har bir banka 3,7 V; 2S — ketma-ket ikki banka." },
    { q: 'Pichoqning asosiy vazifasi nima?', options: ['Robotni bezash', 'Sensorlarni himoya qilish', "Raqib tagiga kirib, uni yerdan ko'tarish", 'Robotni sekinlashtirish'], explain: "Yerdan uzilgan g'ildirak tortishishni yo'qotadi — raqibni itarish osonlashadi." },
  ],
  practiceTitle: "Robotingizni o'zgartirib ko'ring",
  practiceText: "Garajda robotingizni oching va biror narsani o'zgartiring: batareya yoki g'ildirak o'qi joylashuvini suring, og'irlik markazi qanday ko'chishini kuzating. Robot qoidalarga mos holda yangi versiyani saqlang.",
};

const l4: LessonText = {
  title: 'Sensorlar: raqib va chegara',
  summary: "IR, ToF va ultratovush sensorlari qanday ishlaydi, chiziq sensori chegarani qanday sezadi.",
  theory: [
    { t: 'p', text: "Avtonom robot dunyoni faqat sensorlari orqali «ko'radi». Sumo roboti ikki savolga javob topishi kerak: raqib qayerda va ring chegarasi qayerda." },
    { t: 'h', text: 'Masofa sensorlari' },
    { t: 'table', head: ['Tur', 'Qanday ishlaydi', 'Masofa', 'Xususiyati'], rows: [
      ['IR (Sharp)', "Infraqizil nur yuboradi, qaytgan nur burchagini o'lchaydi", '4–30 sm', 'Tor nur, arzon, shovqini bor'],
      ['ToF (VL53L0X)', "Lazer impulsining borib-kelish vaqtini o'lchaydi", '3–100 sm', 'Aniq, yengil, tez'],
      ['Ultratovush (HC-SR04)', "Tovush impulsi va aks-sadosi orasidagi vaqt", '2–150 sm', "Keng burchak, sekin, og'irroq"],
    ] },
    { t: 'ul', items: [
      "Ko'rish burchagi tor bo'lsa, raqib yo'nalishi aniq bilinadi, lekin uni topish qiyinroq.",
      "Sensor soniyasiga cheklangan marta o'lchaydi. Robot juda tez aylansa, raqib ikki o'lchov orasida «o'tib ketadi».",
      "Sensorlarni yelpig'ichsimon joylashtirish (masalan, −40°, 0°, +40°) raqib qaysi tomonda ekanini bilishga yordam beradi.",
    ] },
    { t: 'h', text: 'Chiziq sensorlari' },
    { t: 'p', text: "Chiziq sensori (masalan, QTR-1A) pastga infraqizil nur yuboradi va qaytgan yorug'likni o'lchaydi. Qora dohyo nurni yutadi, oq chegara qaytaradi. Sensorlar robotning eng oldingi burchaklariga qo'yiladi: qaysi biri birinchi sezsa, chegara o'sha tomonda." },
    { t: 'note', text: "Tormoz yo'li: robot chiziqni sezgandan keyin to'xtashi uchun masofa kerak. Tezlik ikki baravar oshsa, tormoz yo'li to'rt baravar uzayadi. Juda tez robot chiziqni sezadi, lekin to'xtashga ulgurmaydi." },
  ],
  vizIntro: "Raqibni suring va robotni buring: sensor nimani ko'rayotganini kuzating.",
  viz: {
    oppX: 'Raqib: chap–o\'ng',
    oppY: 'Raqib: masofa',
    heading: 'Robot burchagi',
    kind: 'Sensor turi',
    ir: 'IR',
    tof: 'ToF',
    us: 'Ultratovush',
    reading: "Sensor ko'rsatkichi",
    nothing: "raqib ko'rinmayapti",
    cm: 'sm',
    lineL: 'Chap chiziq sensori',
    lineR: "O'ng chiziq sensori",
    white: 'oq chiziq',
    black: 'qora sirt',
    robotY: 'Robot: chegaraga yaqinlashish',
  },
  codeIntro: "Sharp IR sensorining analog chiqishini santimetrga aylantirish va chiziq sensorini o'qish:",
  code: `const int IR_PIN = A1;          // Sharp GP2Y0A41 (4–30 sm)
const int LINE_LEFT = A2;       // QTR-1A chap
const int LINE_RIGHT = A3;      // QTR-1A o'ng
const int LINE_THRESHOLD = 300; // kalibrlashda aniqlanadi

// Sharp sensori: kuchlanish masofaga teskari proporsional
float distanceCm() {
  long sum = 0;
  for (int i = 0; i < 5; i++) sum += analogRead(IR_PIN);  // shovqinni kamaytirish
  float volts = (sum / 5.0) * 5.0 / 1023.0;
  if (volts < 0.4) return 30.0;          // juda uzoq: hech narsa yo'q
  return 12.08 / (volts - 0.2) ;         // taxminiy formula (datasheet egri chizig'i)
}

// Oq sirt ko'p nur qaytaradi -> QTR-1A chiqishida past qiymat
bool onLine(int pin) {
  return analogRead(pin) < LINE_THRESHOLD;
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.print(distanceCm());
  Serial.print(" sm  chap:");
  Serial.print(onLine(LINE_LEFT));
  Serial.print(" o'ng:");
  Serial.println(onLine(LINE_RIGHT));
  delay(100);
}`,
  quiz: [
    { q: 'ToF sensori masofani qanday o\'lchaydi?', options: ['Tovush aks-sadosi bilan', 'Magnit maydoni bilan', 'Kamera tasviri bilan', "Lazer impulsining borib-kelish vaqti bilan"], explain: "ToF — Time of Flight, ya'ni uchish vaqti." },
    { q: "Chiziq sensori oq chegarani qanday ajratadi?", options: ['Rangli kamera orqali', "Oq sirt nurni ko'proq qaytaradi", 'Chiziq issiqroq bo\'ladi', 'Chiziq balandroq'], explain: "Qora sirt infraqizil nurni yutadi, oq sirt qaytaradi." },
    { q: 'Robot juda tez aylanib qidirsa nima bo\'ladi?', options: ["Sensor ikki o'lchov orasida raqibni o'tkazib yuborishi mumkin", 'Sensor aniqroq ishlaydi', 'Batareya zaryadlanadi', 'Hech narsa o\'zgarmaydi'], explain: "Sensor soniyasiga cheklangan marta o'lchaydi." },
    { q: 'Tezlik ikki baravar oshsa, tormoz yo\'li qanday o\'zgaradi?', options: ["O'zgarmaydi", 'Ikki baravar uzayadi', "To'rt baravar uzayadi", 'Ikki baravar qisqaradi'], explain: "Tormoz yo'li tezlik kvadratiga proporsional: s = v² / (2a)." },
    { q: "Chiziq sensorlarini qayerga qo'ygan ma'qul?", options: ['Robot markaziga', "Robotning eng oldingi burchaklariga", 'Ustiga', 'Batareya ostiga'], explain: "Chegarani imkon qadar erta sezish kerak — tormozlanish uchun masofa qolsin." },
  ],
  practiceTitle: 'Sensorlarni joylashtiring',
  practiceText: "Garajda robotingizga 3 ta masofa sensori (yelpig'ichsimon: chap, o'rta, o'ng) va 4 ta chiziq sensori (to'rt burchakka) o'rnating. Robot qoidalarga mos bo'lib qolishi kerak. Saqlang.",
};

const l5: LessonText = {
  title: 'Birinchi dastur: holat mashinasi',
  summary: "Qidirish, hujum va chegaradan qochish — robot miyasining uchta asosiy holati.",
  theory: [
    { t: 'p', text: "Robot dasturi juda tez takrorlanadigan sikldan iborat: sensorlarni o'qi → qaror qabul qil → motorlarga buyruq ber. SumoArena'da bu sikl soniyasiga 120 marta ishlaydi." },
    { t: 'h', text: 'Holat mashinasi' },
    { t: 'p', text: "Holat mashinasi (state machine) — robot har lahzada bitta aniq «holat»da bo'ladi va sensor ma'lumotiga qarab boshqa holatga o'tadi. Eng sodda sumo roboti uchun uchta holat yetarli:" },
    { t: 'ul', items: [
      "QIDIRISH — raqib ko'rinmayapti: joyida sekin aylan.",
      "HUJUM — raqib ko'rindi: to'liq tezlikda oldinga.",
      "QOCHISH — chiziq sezildi: orqaga yur, burilib ol, yana qidir.",
    ] },
    { t: 'h', text: 'Ustuvorlik' },
    { t: 'p', text: "Eng muhim qoida: chegara tekshiruvi doim birinchi turadi. Raqib qanchalik yaqin bo'lmasin, ringdan chiqib ketgan robot yutqazadi. Shuning uchun dasturda avval «chiziq sezildimi?», keyin «raqib ko'rinyaptimi?» so'raladi." },
    { t: 'h', text: 'delay() nima uchun xavfli' },
    { t: 'p', text: "«0,3 soniya kut» buyrug'i paytida dastur sensorlarga qaramaydi. Shu vaqt ichida raqib yon tomondan kelishi yoki robot orqa chegaraga yetib borishi mumkin. Tajribali dasturchilar kutish o'rniga vaqtni tekshiradigan holatlardan foydalanadi (pastdagi Arduino kodiga qarang)." },
    { t: 'h', text: 'Aldash taktikalari' },
    { t: 'ul', items: [
      "To'g'ri hujum o'rniga yoy bo'ylab yon tomondan kirish: raqibning yoni pichoq bilan himoyalanmagan.",
      "Uzoq itarishib qolganda chekinib, boshqa burchakdan qayta hujum qilish.",
      "Raqibni oxirgi ko'rilgan tomonga qarab qidirish.",
    ] },
  ],
  vizIntro: "Sensor signallarini yoqib-o'chiring va robot qaysi holatga o'tishini ko'ring.",
  viz: {
    line: 'Chiziq sezildi',
    opponent: "Raqib ko'rinyapti",
    search: 'QIDIRISH',
    attack: 'HUJUM',
    escape: 'QOCHISH',
    searchText: 'Joyida aylanib, raqibni izlaydi',
    attackText: "To'liq tezlikda oldinga",
    escapeText: 'Orqaga, keyin burilish',
    motors: 'Motorlar',
    left: 'chap',
    right: "o'ng",
    priority: "Chiziq signali raqibdan ustun: ikkalasi yoniq bo'lsa ham robot qochadi.",
  },
  codeIntro: "Xuddi shu mantiq Arduino'da — delay() ishlatmasdan, millis() bilan:",
  code: `enum State { SEARCH, ATTACK, BACK, TURN };
State state = SEARCH;
unsigned long stateUntil = 0;   // joriy manyovr qachon tugaydi

// Bu funksiyalar oldingi darslarda yozilgan
bool lineDetected();            // chiziq sensorlaridan biri oq chiziqda
bool opponentVisible();         // masofa sensori raqibni ko'ryapti
void drive(int left, int right);

void setState(State next, unsigned long durationMs) {
  state = next;
  stateUntil = millis() + durationMs;
}

void loop() {
  // 1) Chegara — eng yuqori ustuvorlik
  if (lineDetected() && state != BACK) setState(BACK, 250);

  switch (state) {
    case BACK:                        // orqaga chekinish
      drive(-255, -255);
      if (millis() >= stateUntil) setState(TURN, 200);
      break;

    case TURN:                        // chegaradan burilib olish
      drive(200, -200);
      if (millis() >= stateUntil) state = SEARCH;
      break;

    case SEARCH:                      // raqibni qidirish
      drive(110, -110);
      if (opponentVisible()) state = ATTACK;
      break;

    case ATTACK:                      // hujum
      drive(255, 255);
      if (!opponentVisible()) state = SEARCH;
      break;
  }
}`,
  quiz: [
    { q: 'Dasturda qaysi tekshiruv birinchi turishi kerak?', options: ["Raqib ko'rinyaptimi", 'Chiziq sezildimi', 'Batareya zaryadi', 'Vaqt qancha o\'tdi'], explain: "Ringdan chiqish — darhol mag'lubiyat, shuning uchun chegara eng ustuvor." },
    { q: 'Holat mashinasi nima?', options: ["Robot har lahzada bitta holatda bo'lib, shartlarga ko'ra boshqasiga o'tadigan dastur tuzilishi", 'Motor turi', 'Sensor nomi', 'Batareya zaryadlovchisi'], explain: "Holatlar va ular orasidagi o'tishlar dasturni tushunarli va ishonchli qiladi." },
    { q: 'Nega uzoq delay() xavfli?', options: ['Batareyani tez tugatadi', 'Motorni qizdiradi', "Kutish paytida dastur sensorlarni o'qimaydi", 'Kontrollerni buzadi'], explain: "Robot «ko'r» bo'lib qoladi: raqibni ham, chegarani ham sezmaydi." },
    { q: "Raqib ko'rinmasa, eng sodda robot nima qiladi?", options: ["To'xtab turadi", "To'g'ri oldinga yuradi", 'Orqaga yuradi', 'Joyida aylanib qidiradi'], explain: "Joyida aylanish — atrofni sensor bilan «skanerlash»ning eng oddiy usuli." },
    { q: 'Yon tomondan hujum nega foydali?', options: ["Raqibning yoni pichoq bilan himoyalanmagan", 'Robot tezroq yuradi', 'Sensorlar yaxshiroq ko\'radi', 'Qoidalar shuni talab qiladi'], explain: "Pichoq odatda faqat old tomonda — yondan itarish osonroq." },
  ],
  practiceTitle: 'Oson botni yenging',
  practiceText: "«Miya» bo'limida dasturingizni oching, bloklarni o'rganing va xohlasangiz o'zgartiring. Keyin arenada oson botga qarshi jangda g'alaba qozoning (2 Yuko).",
};

const lessons: Record<string, LessonText> = {
  'robot-sumo-nima': l1,
  'sinflar-va-dohyo': l2,
  'robot-tuzilishi': l3,
  sensorlar: l4,
  'birinchi-dastur': l5,
};

export default lessons;
