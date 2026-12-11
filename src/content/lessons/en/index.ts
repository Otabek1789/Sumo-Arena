import type { LessonText } from '../types';

const SOURCES = [
  'Wikipedia: Robot-sumo — en.wikipedia.org/wiki/Robot-sumo',
  'Robot Room: Illustrated Guide to American Robot Sumo — robotroom.com/SumoRules.html',
  'RoboGames: Unified Sumo Robot Rules — robogames.net/rules/all-sumo.php',
];

const l1: LessonText = {
  title: 'What is robot-sumo?',
  summary: 'How the sport began, how a winner is decided and why a heavier robot pushes harder.',
  theory: [
    { t: 'p', text: 'Robot-sumo is a competition in which two robots try to push each other out of a circular ring called the dohyo. The first robot to leave the ring loses the round. The rule is simple, but to win you need to understand mechanics, electronics and programming together.' },
    { t: 'h', text: 'A short history' },
    { t: 'p', text: 'The idea came from Japan, from Hiroshi Nozawa, the founder of the company FUJISOFT. A trial tournament with 33 participants was held in 1989, followed in 1990 by the first official All Japan Robot-Sumo Tournament. Today the sport is played in schools and universities all over the world.' },
    { t: 'h', text: 'Two types: autonomous and radio-controlled' },
    { t: 'ul', items: [
      'An autonomous robot — once the match starts, nobody touches it. It uses its sensors to find the opponent and the edge of the ring on its own, and its program makes the decisions.',
      'A radio-controlled (RC) robot — an operator drives it with a remote control.',
      "In SumoArena you build an autonomous robot: you program the robot's “brain” yourself.",
    ] },
    { t: 'h', text: 'How a winner is decided' },
    { t: 'ul', items: [
      'A robot that pushes its opponent out of the ring earns 1 Yuko point.',
      'A match usually lasts up to 3 rounds; the first robot to score 2 Yuko wins.',
      'Each round lasts at most 3 minutes.',
    ] },
    { t: 'h', text: 'The key physics: friction' },
    { t: 'p', text: "The robot's wheels “push” the ground backward, and the ground pushes the robot forward. This force is limited by friction: F = μ · N. Here μ is the tire's coefficient of friction and N is the force pressing the wheels against the ground (the robot's weight). That is why a heavier robot with better tires pushes harder — and no matter how powerful the motor is, you cannot go beyond this limit: the wheels simply slip." },
    { t: 'note', text: 'Rules and numbers vary from competition to competition. These lessons use the most common values; be sure to read the rules of your own competition.' },
  ],
  vizIntro: 'Two robots are pushing head to head. Change the mass and tire friction and watch who wins.',
  viz: {
    red: 'Red robot',
    white: 'White robot',
    mass: 'Mass',
    mu: 'Friction (μ)',
    force: 'Pushing force',
    redWins: 'The red robot is stronger: it pushes its opponent back',
    whiteWins: 'The white robot is stronger: it pushes its opponent back',
    equal: 'The forces are equal: neither robot moves',
    formula: 'F = μ · m · g',
  },
  codeIntro: 'On a real robot, the very first program is a motor test. Here is an example for an Arduino Nano and a TB6612FNG driver:',
  code: `// Motor driver (TB6612FNG) pins
const int PWMA = 5;   // left motor speed (PWM)
const int AIN1 = 7;   // left motor direction
const int AIN2 = 8;
const int PWMB = 6;   // right motor speed (PWM)
const int BIN1 = 9;   // right motor direction
const int BIN2 = 10;

// Speed: -255 (full reverse) ... 255 (full forward)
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
  delay(5000);        // wait 5 seconds after the start signal
}

void loop() {
  drive(200, 200);    // forward
  delay(500);
  drive(0, 0);        // stop
  delay(1000);
}`,
  quiz: [
    { q: 'When does a round of robot-sumo end?', options: ['When a robot first touches its opponent', 'When one of the robots leaves the ring', "When a robot's battery runs out", 'When the referee blows the whistle'], explain: 'The first robot to leave the ring (touch the outside) loses the round.' },
    { q: 'How many Yuko do you usually need to win a match?', options: ['1', '3', '2', '5'], explain: 'Up to three rounds are played, and the first robot to score 2 Yuko wins.' },
    { q: 'What is an autonomous robot?', options: ['A robot that makes its own decisions once the match starts', 'A robot driven with a remote control', 'A robot that can only drive straight', 'A robot that works without a battery'], explain: 'Nobody touches an autonomous robot during the match: the program decides everything.' },
    { q: 'Which formula gives the limit of the pushing force?', options: ['F = m · a', 'F = U · I', 'F = m / μ', 'F = μ · N'], explain: 'Traction is limited by friction: μ is the coefficient of friction, N is the force pressing on the ground.' },
    { q: 'Two robots have identical motors, but one is twice as heavy. Which one pushes harder?', options: ['The lighter one, because it is faster', 'The heavier one, because its wheels are pressed harder against the ground', 'They are equal', 'It is impossible to tell'], explain: 'A larger N means a larger μ · N: the wheels can transmit more force without slipping.' },
  ],
  practiceTitle: 'Watch your first match',
  practiceText: 'Go to the Arena and play one match against the easy bot. Your robot already comes with a ready-made program. Notice how the robots search for the opponent and how they stop at the border.',
  sources: SOURCES,
};

const l2: LessonText = {
  title: 'Classes and the dohyo',
  summary: 'The Mega, Mini, Micro and Nano classes, ring dimensions and the start procedure.',
  theory: [
    { t: 'p', text: 'Robots are divided into classes by size and weight. The rules all come down to one thing: at the start, the robot must fit inside a set square and must not exceed the limit on the scale.' },
    { t: 'table', head: ['Class', 'Size (width × length)', 'Height', 'Weight', 'Dohyo diameter'], rows: [
      ['Mega (3 kg)', '20 × 20 cm', 'unlimited', '3 kg', '154 cm'],
      ['Mini', '10 × 10 cm', 'unlimited', '500 g', '77 cm'],
      ['Micro', '5 × 5 cm', '5 cm', '100 g', '38.5 cm'],
      ['Nano', '2.5 × 2.5 cm', '2.5 cm', '25 g', '19.25 cm'],
    ] },
    { t: 'note', text: 'There are differences: for example, some sources give 50 g for the Nano class, and height limits vary too. A robot is usually allowed to “unfold” (get bigger) after the start.' },
    { t: 'h', text: 'The dohyo (ring)' },
    { t: 'ul', items: [
      'The surface is black, with a white border line around the edge. The line counts as part of the ring.',
      'Mega: 5 cm high, 5 cm wide border, steel top. Mini: 2.5 cm high, 2.5 cm border, usually made of wood.',
      'In the middle there are two brown starting lines (shikiri-sen): the robots are placed behind them.',
      'The Micro and Nano dohyos are exact scaled-down copies of the Mini dohyo.',
    ] },
    { t: 'h', text: 'The start procedure' },
    { t: 'p', text: 'Under the traditional rules, the operator presses a button and the robot must not move at all for 5 seconds. Moving early earns a warning; a second warning means losing the round. Many competitions today use a start module triggered by the referee’s remote instead: the robot starts as soon as the signal arrives. The rules of each competition say which method is used.' },
    { t: 'h', text: 'Magnets and other restrictions' },
    { t: 'ul', items: [
      'Magnets are widely used in the Mega class, which has a steel dohyo. On a wooden dohyo magnets are useless, and many competitions ban them in the smaller classes.',
      'Sticky tires, glue, devices that “blind” the opponent’s sensors and damaging the dohyo are usually forbidden.',
      'The rules on suction (vacuum) devices depend on the competition.',
    ] },
  ],
  vizIntro: 'Choose a class: the robot and the dohyo are drawn to the same scale.',
  viz: {
    robot: 'Robot',
    dohyo: 'Dohyo',
    border: 'Border width',
    height: 'Dohyo height',
    mass: 'Weight limit',
    ratio: 'How many times wider the dohyo is than the robot',
    times: 'times',
    unlimited: 'unlimited',
    robotHeight: 'Robot height',
  },
  codeIntro: 'It is better to write the 5-second wait with millis() rather than delay(): that way you can still read the sensors while waiting.',
  code: `const int START_BUTTON = 2;      // start button (connected to GND)
const unsigned long WAIT_MS = 5000;

bool started = false;
unsigned long pressedAt = 0;

void setup() {
  pinMode(START_BUTTON, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  // 1) Wait for the button to be pressed
  if (pressedAt == 0) {
    if (digitalRead(START_BUTTON) == LOW) pressedAt = millis();
    return;
  }

  // 2) For 5 seconds the robot stays still and the LED blinks
  if (!started) {
    digitalWrite(LED_BUILTIN, (millis() / 250) % 2);
    if (millis() - pressedAt >= WAIT_MS) started = true;
    return;
  }

  // 3) The match has started: the main algorithm runs from here
  fight();
}

void fight() {
  // search, attack, avoid the border ...
}`,
  quiz: [
    { q: 'What is the weight limit for a Mini sumo robot?', options: ['100 g', '3 kg', '500 g', '1 kg'], explain: 'Mini class: 10 × 10 cm and 500 g.' },
    { q: 'What is the diameter of the Mega class dohyo?', options: ['154 cm', '77 cm', '100 cm', '200 cm'], explain: 'The Mega (3 kg) dohyo is 154 cm; the Mini dohyo is exactly half that size — 77 cm.' },
    { q: 'What does the white border line belong to?', options: ['The outside of the ring', 'The inside of the ring', 'Neither', 'Only the referee'], explain: 'The line is part of the ring: a robot standing on it has not lost yet.' },
    { q: 'Under the traditional rules, what does the robot do after the start button is pressed?', options: ['Attacks immediately', 'Drives backward', 'Spins around once', 'Stays still for 5 seconds'], explain: 'The 5-second wait gives the operator time to step away from the ring. In competitions with start modules this works differently.' },
    { q: 'Why are magnets mainly used in the Mega class?', options: ['Because the top of the Mega dohyo is steel', 'Because Mega robots are light', 'Because magnets only fit in a large robot', 'Because the smaller classes have no motors'], explain: 'A magnet is only attracted to a steel surface; it presses the robot against the ground and increases traction.' },
  ],
  practiceTitle: 'Bring your robot close to the weight limit',
  practiceText: 'Open your Mini robot in the Garage. In the “Ballast & magnets” tab, add extra weight to bring the mass up to at least 450 g — but do not go over 500 g, and make sure the robot still follows the rules. Then save.',
  sources: SOURCES,
};

const l3: LessonText = {
  title: 'What a robot is made of',
  summary: 'Chassis, motors, wheels, blade, battery, driver and controller — what each one is for.',
  theory: [
    { t: 'p', text: 'A sumo robot is a small but complete engineering system. Every gram and every millimeter counts, so choosing parts is always a trade-off: speed or force, lightness or strength.' },
    { t: 'h', text: 'Mechanics' },
    { t: 'ul', items: [
      'Chassis — the base that everything is mounted on. Plastic (3D-printed) is light and cheap; aluminum and steel are strong and also lower the center of mass.',
      'Motors — DC motors with a gearbox. A high gear ratio (100:1) gives high torque and low speed; a low one (30:1) gives the opposite.',
      'Wheels and tires — this is where the pushing force is created. A silicone tire “grips” better than rubber (higher μ).',
      "Blade — the sloped plate at the front. Its edge rests on the ground, slides under the opponent and lifts the opponent's wheels off the ground.",
    ] },
    { t: 'h', text: 'Electronics' },
    { t: 'ul', items: [
      "Microcontroller (Arduino Nano, STM32, ESP32) — the robot's brain: it reads the sensors and sends commands to the motors.",
      "Motor driver (TB6612FNG, DRV8833) — turns the controller's weak signal into the large current a motor needs. If the driver cannot supply enough current, the motor cannot deliver its full power.",
      'LiPo battery — light and powerful. 2S = 7.4 V, 3S = 11.1 V. The “C” rating tells you how much current the battery can deliver.',
      "Start module — a small board that receives the start/stop signal from the referee's remote.",
    ] },
    { t: 'note', text: 'LiPo safety: never puncture or short-circuit the battery, never let a single cell drop below 3.0 V, charge only with a balance charger and under supervision, and never use a swollen battery.' },
    { t: 'h', text: 'Center of mass' },
    { t: 'p', text: 'The lower the center of mass (CoM), the harder the robot is to tip over. When the CoM is close to the axle of the drive wheels, most of the weight rests on the wheels and traction increases. But if the front becomes too light, the blade lifts off the ground and the opponent gets underneath you.' },
  ],
  vizIntro: 'Click a part to see what it does.',
  viz: {
    chassis: "Chassis — the robot's base. Every part is mounted on it; its material determines weight and strength.",
    motor: 'Motor — a geared DC motor that turns the wheel. The gearbox trades speed for torque.',
    wheel: "Wheel — the tire's friction sets the limit of the pushing force.",
    blade: "Blade — slides under the opponent and lifts its wheels off the ground.",
    battery: 'Battery — a LiPo pack. It is a heavy part, so its position strongly affects the center of mass.',
    controller: 'Microcontroller — runs the program: reads the sensors and sends commands to the motors.',
    driver: "Motor driver — turns the controller's signal into a strong current for the motors.",
    distance: 'Distance sensor — “sees” the opponent and measures the distance to it.',
    line: 'Line sensor — faces down and detects the white border line.',
    hint: 'Select a part',
    names_chassis: 'Chassis',
    names_motor: 'Motor',
    names_wheel: 'Wheel',
    names_blade: 'Blade',
    names_battery: 'Battery',
    names_controller: 'Controller',
    names_driver: 'Driver',
    names_distance: 'Distance sensor',
    names_line: 'Line sensor',
  },
  codeIntro: 'Monitoring the battery voltage is the simplest way to protect a LiPo. It is connected to pin A0 through a voltage divider (10 kΩ + 4.7 kΩ):',
  code: `const int BATTERY_PIN = A0;
const float R1 = 10000.0;        // between battery (+) and A0
const float R2 = 4700.0;         // between A0 and GND
const float LOW_VOLTAGE = 6.4;   // 2S LiPo: 3.2 V per cell

float batteryVoltage() {
  int raw = analogRead(BATTERY_PIN);            // 0..1023
  float pinVoltage = raw * 5.0 / 1023.0;        // voltage at A0
  return pinVoltage * (R1 + R2) / R2;           // voltage at the battery
}

void setup() {
  Serial.begin(9600);
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  float v = batteryVoltage();
  Serial.println(v);

  if (v < LOW_VOLTAGE) {
    // The battery is low: turn the motors off and warn with the LED
    digitalWrite(LED_BUILTIN, (millis() / 100) % 2);
  }
  delay(200);
}`,
  quiz: [
    { q: 'What is a motor driver for?', options: ["To turn the controller's signal into a large current for the motor", 'To charge the battery', 'To see the opponent', 'To make the robot heavier'], explain: 'A microcontroller pin supplies a few milliamps, but a motor needs amps.' },
    { q: 'How does a motor with a 100:1 gear ratio compare to one with 30:1?', options: ['Faster and weaker', 'The same', 'Lighter', 'Slower, but with more torque'], explain: 'A gearbox trades speed for torque.' },
    { q: 'What happens when the center of mass is low?', options: ['The robot drives faster', 'The robot becomes harder to tip over', 'The battery lasts longer', 'The sensors work more accurately'], explain: 'A low center of mass means stability.' },
    { q: 'What is the nominal voltage of a 2S LiPo battery?', options: ['3.7 V', '11.1 V', '7.4 V', '5 V'], explain: 'Each cell is 3.7 V; 2S means two cells in series.' },
    { q: 'What is the main job of the blade?', options: ['To decorate the robot', 'To protect the sensors', 'To slide under the opponent and lift it off the ground', 'To slow the robot down'], explain: 'A wheel lifted off the ground loses traction — which makes the opponent easier to push.' },
  ],
  practiceTitle: 'Try changing your robot',
  practiceText: 'Open your robot in the Garage and change something: move the battery or the wheel axle and watch how the center of mass shifts. Save a new version while the robot still follows the rules.',
};

const l4: LessonText = {
  title: 'Sensors: the opponent and the border',
  summary: 'How IR, ToF and ultrasonic sensors work, and how a line sensor detects the border.',
  theory: [
    { t: 'p', text: 'An autonomous robot “sees” the world only through its sensors. A sumo robot has to answer two questions: where is the opponent, and where is the edge of the ring?' },
    { t: 'h', text: 'Distance sensors' },
    { t: 'table', head: ['Type', 'How it works', 'Range', 'Characteristics'], rows: [
      ['IR (Sharp)', 'Emits infrared light and measures the angle of the reflected beam', '4–30 cm', 'Narrow beam, cheap, noisy'],
      ['ToF (VL53L0X)', 'Measures the round-trip time of a laser pulse', '3–100 cm', 'Accurate, light, fast'],
      ['Ultrasonic (HC-SR04)', 'Measures the time between a sound pulse and its echo', '2–150 cm', 'Wide angle, slow, heavier'],
    ] },
    { t: 'ul', items: [
      'With a narrow field of view you know the direction of the opponent precisely, but the opponent is harder to find.',
      'A sensor takes a limited number of readings per second. If the robot spins too fast, the opponent can “slip past” between two readings.',
      'Arranging the sensors in a fan (for example −40°, 0°, +40°) helps you tell which side the opponent is on.',
    ] },
    { t: 'h', text: 'Line sensors' },
    { t: 'p', text: 'A line sensor (for example the QTR-1A) shines infrared light downward and measures how much is reflected. The black dohyo absorbs the light, while the white border reflects it. The sensors are placed at the front corners of the robot: whichever one triggers first tells you which side the border is on.' },
    { t: 'note', text: 'Braking distance: after detecting the line, the robot needs some distance to stop. If the speed doubles, the braking distance becomes four times longer. A robot that is too fast will detect the line but will not be able to stop in time.' },
  ],
  vizIntro: 'Move the opponent and turn the robot: watch what the sensor sees.',
  viz: {
    oppX: 'Opponent: left–right',
    oppY: 'Opponent: distance',
    heading: 'Robot heading',
    kind: 'Sensor type',
    ir: 'IR',
    tof: 'ToF',
    us: 'Ultrasonic',
    reading: 'Sensor reading',
    nothing: 'opponent not visible',
    cm: 'cm',
    lineL: 'Left line sensor',
    lineR: 'Right line sensor',
    white: 'white line',
    black: 'black surface',
    robotY: 'Robot: approaching the border',
  },
  codeIntro: "Converting a Sharp IR sensor's analog output to centimeters and reading a line sensor:",
  code: `const int IR_PIN = A1;          // Sharp GP2Y0A41 (4–30 cm)
const int LINE_LEFT = A2;       // QTR-1A left
const int LINE_RIGHT = A3;      // QTR-1A right
const int LINE_THRESHOLD = 300; // determined during calibration

// Sharp sensor: the voltage is inversely proportional to the distance
float distanceCm() {
  long sum = 0;
  for (int i = 0; i < 5; i++) sum += analogRead(IR_PIN);  // reduce noise
  float volts = (sum / 5.0) * 5.0 / 1023.0;
  if (volts < 0.4) return 30.0;          // too far: nothing there
  return 12.08 / (volts - 0.2) ;         // approximate formula (datasheet curve)
}

// A white surface reflects more light -> low value at the QTR-1A output
bool onLine(int pin) {
  return analogRead(pin) < LINE_THRESHOLD;
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.print(distanceCm());
  Serial.print(" cm  left:");
  Serial.print(onLine(LINE_LEFT));
  Serial.print(" right:");
  Serial.println(onLine(LINE_RIGHT));
  delay(100);
}`,
  quiz: [
    { q: 'How does a ToF sensor measure distance?', options: ['With a sound echo', 'With a magnetic field', 'With a camera image', 'By the round-trip time of a laser pulse'], explain: 'ToF stands for Time of Flight.' },
    { q: 'How does a line sensor tell the white border apart?', options: ['With a color camera', 'A white surface reflects more light', 'The line is warmer', 'The line is higher'], explain: 'A black surface absorbs infrared light; a white surface reflects it.' },
    { q: 'What happens if the robot spins too fast while searching?', options: ['The sensor may miss the opponent between two readings', 'The sensor works more accurately', 'The battery charges', 'Nothing changes'], explain: 'A sensor takes a limited number of readings per second.' },
    { q: 'If the speed doubles, how does the braking distance change?', options: ['It stays the same', 'It doubles', 'It becomes four times longer', 'It is halved'], explain: 'Braking distance is proportional to the square of the speed: s = v² / (2a).' },
    { q: 'Where is the best place for the line sensors?', options: ['At the center of the robot', 'At the front corners of the robot', 'On top', 'Under the battery'], explain: 'You need to detect the border as early as possible, so there is still room to brake.' },
  ],
  practiceTitle: 'Place the sensors',
  practiceText: 'In the Garage, fit your robot with 3 distance sensors (in a fan: left, center, right) and 4 line sensors (one at each corner). The robot must still follow the rules. Save it.',
};

const l5: LessonText = {
  title: 'Your first program: the state machine',
  summary: "Search, attack and escape from the border — the three basic states of a robot's brain.",
  theory: [
    { t: 'p', text: 'A robot program is a loop that repeats very quickly: read the sensors → make a decision → send commands to the motors. In SumoArena this loop runs 120 times per second.' },
    { t: 'h', text: 'The state machine' },
    { t: 'p', text: 'A state machine means that at any moment the robot is in exactly one “state”, and it switches to another state depending on what its sensors report. Three states are enough for the simplest sumo robot:' },
    { t: 'ul', items: [
      'SEARCH — the opponent is not visible: spin slowly in place.',
      'ATTACK — the opponent is visible: full speed ahead.',
      'ESCAPE — the line is detected: back up, turn away, then search again.',
    ] },
    { t: 'h', text: 'Priority' },
    { t: 'p', text: 'The most important rule: the border check always comes first. No matter how close the opponent is, a robot that leaves the ring loses. So the program asks “has the line been detected?” first, and only then “is the opponent visible?”' },
    { t: 'h', text: 'Why delay() is dangerous' },
    { t: 'p', text: 'During a “wait 0.3 seconds” command the program does not look at the sensors. In that time the opponent may come at you from the side, or the robot may reach the border behind it. Experienced programmers use states that check the time instead of waiting (see the Arduino code below).' },
    { t: 'h', text: 'Deception tactics' },
    { t: 'ul', items: [
      "Instead of attacking head-on, come in from the side along an arc: the opponent's side is not protected by a blade.",
      'When a pushing contest drags on, back off and attack again from a different angle.',
      'Search toward the side where the opponent was last seen.',
    ] },
  ],
  vizIntro: 'Switch the sensor signals on and off and see which state the robot moves to.',
  viz: {
    line: 'Line detected',
    opponent: 'Opponent visible',
    search: 'SEARCH',
    attack: 'ATTACK',
    escape: 'ESCAPE',
    searchText: 'Spins in place, looking for the opponent',
    attackText: 'Full speed ahead',
    escapeText: 'Backs up, then turns',
    motors: 'Motors',
    left: 'left',
    right: 'right',
    priority: 'The line signal takes priority over the opponent: even with both on, the robot escapes.',
  },
  codeIntro: 'The same logic on an Arduino — using millis() instead of delay():',
  code: `enum State { SEARCH, ATTACK, BACK, TURN };
State state = SEARCH;
unsigned long stateUntil = 0;   // when the current maneuver ends

// These functions were written in earlier lessons
bool lineDetected();            // one of the line sensors is on the white line
bool opponentVisible();         // a distance sensor sees the opponent
void drive(int left, int right);

void setState(State next, unsigned long durationMs) {
  state = next;
  stateUntil = millis() + durationMs;
}

void loop() {
  // 1) The border has the highest priority
  if (lineDetected() && state != BACK) setState(BACK, 250);

  switch (state) {
    case BACK:                        // back away
      drive(-255, -255);
      if (millis() >= stateUntil) setState(TURN, 200);
      break;

    case TURN:                        // turn away from the border
      drive(200, -200);
      if (millis() >= stateUntil) state = SEARCH;
      break;

    case SEARCH:                      // search for the opponent
      drive(110, -110);
      if (opponentVisible()) state = ATTACK;
      break;

    case ATTACK:                      // attack
      drive(255, 255);
      if (!opponentVisible()) state = SEARCH;
      break;
  }
}`,
  quiz: [
    { q: 'Which check should come first in the program?', options: ['Is the opponent visible?', 'Has the line been detected?', 'The battery charge', 'How much time has passed'], explain: 'Leaving the ring means losing immediately, so the border has the highest priority.' },
    { q: 'What is a state machine?', options: ['A program structure in which the robot is in one state at a time and switches to another depending on conditions', 'A type of motor', 'The name of a sensor', 'A battery charger'], explain: 'States and the transitions between them make a program clear and reliable.' },
    { q: 'Why is a long delay() dangerous?', options: ['It drains the battery quickly', 'It overheats the motor', 'The program does not read the sensors while waiting', 'It damages the controller'], explain: 'The robot goes “blind”: it detects neither the opponent nor the border.' },
    { q: 'What does the simplest robot do when the opponent is not visible?', options: ['Stands still', 'Drives straight ahead', 'Drives backward', 'Spins in place to search'], explain: 'Spinning in place is the simplest way to “scan” the surroundings with a sensor.' },
    { q: 'Why is attacking from the side useful?', options: ["The opponent's side is not protected by a blade", 'The robot drives faster', 'The sensors see better', 'The rules require it'], explain: 'The blade is usually only at the front — pushing from the side is easier.' },
  ],
  practiceTitle: 'Beat the easy bot',
  practiceText: 'Open your program in the Brain section, study the blocks and change them if you like. Then win a match against the easy bot in the Arena (2 Yuko).',
};

const lessons: Record<string, LessonText> = {
  'robot-sumo-nima': l1,
  'sinflar-va-dohyo': l2,
  'robot-tuzilishi': l3,
  sensorlar: l4,
  'birinchi-dastur': l5,
};

export default lessons;
