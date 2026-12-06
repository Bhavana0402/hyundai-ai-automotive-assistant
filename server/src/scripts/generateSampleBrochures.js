import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { config } from '../config.js';

const BROCHURE_SPECS = [
  {
    filename: 'Hyundai_CRETA_Electric_Brochure.pdf',
    model: 'Hyundai CRETA Electric',
    tagline: 'Electric SUV — 42 kWh & 51.4 kWh Battery Packs, V2L & Level 2 ADAS',
    pages: [
      {
        title: 'OVERVIEW, BATTERY, CHARGING & PERFORMANCE',
        sections: [
          {
            heading: 'Overview & Dimensions',
            lines: [
              'Model: Hyundai CRETA Electric (Zero-Emission Electric SUV)',
              'Dimensions: Length 4,340 mm, Width 1,790 mm, Height 1,655 mm (with roof rails), Wheelbase 2,610 mm',
              'Wheels & Tyres: R17 (D=436.6 mm) aero alloy wheels with low rolling resistance (LRR) tyres',
              'Storage & Brakes: 22 L front trunk (Frunk); All 4 disc brakes standard',
              'Battery Warranty: 8 Years / 1,60,000 km battery warranty',
            ],
          },
          {
            heading: 'Electric Powertrain, Range & Charging',
            lines: [
              '42 kWh Battery Pack: IPMSM electric motor producing 99 kW (135 PS), 420 km MIDC (Part 1 + Part 2) range; AC 7.4 kW wall box charging 10-100% in 6 hrs',
              '51.4 kWh Long Range Battery Pack: IPMSM electric motor producing 126 kW (171 PS), up to 510 km ARAI/MIDC range, 0-100 km/h acceleration in 7.9 seconds; AC 7.4 kW wall box charging 10-100% in 7 hrs 15 min; equipped with battery heater',
              'DC Fast Charging: 10-80% in 39 minutes using >100 kW / 400V CCS2 DC fast charger',
              'Transmission: Single speed reduction gear with column-type Shift by Wire (SBW)',
            ],
          },
        ],
      },
      {
        title: 'SAFETY, ADAS, COMFORT & TECHNOLOGY',
        sections: [
          {
            heading: 'Safety & ADAS (Hyundai SmartSense Level 2)',
            lines: [
              '52 standard safety features and 75+ advanced safety features',
              'Standard Safety: 6 airbags, ESC, VSM, HAC, HDC, Highline TPMS, EPB with auto hold, all 4 disc brakes, and VESS (Virtual Engine Sound System)',
              'Level 2 ADAS (20 features on Excellence, Knight, and Lounge Edition) with ADAS-linked regenerative braking',
              'Surround View Monitor (SVM 360-degree camera) and Blind-Spot View Monitor (BVM); Dashcam on Knight & Lounge Edition',
            ],
          },
          {
            heading: 'Comfort, Convenience & Technology',
            lines: [
              'Dual 26.03 cm (10.25") curvilinear screens for infotainment and digital instrument cluster',
              'Bose premium 8-speaker sound system, Hyundai Bluelink (70+ connected features), Digital Key, In-car Payment, and 16 OTA map updates',
              'Vehicle-to-Load (V2L inside and outside), Home-to-Car (H2C) with Alexa, 268 embedded voice commands & 132 Hindi voice commands',
              'Voice-enabled smart panoramic sunroof, Dual-zone automatic climate control (DATC), Front ventilated seats',
              '8-way power driver & front passenger seats, Driver memory seat with welcome retract, Passenger walk-in device, Foldable 2nd-row seatback table',
              'Lounge Edition & Knight Highlights: 29.46 cm (11.6") Rear Seat Entertainment System (Lounge Edition) and 2nd-row wireless charger (Knight / Lounge)',
            ],
          },
        ],
      },
      {
        title: 'VARIANTS & BATTERY TRIM LINEUP',
        sections: [
          {
            heading: 'CRETA Electric Variants & Battery Mapping',
            lines: [
              '42 kWh Battery Variants: Executive, Executive Tech, Premium, Excellence, and Excellence Knight',
              '51.4 kWh Long Range Variants: Executive (O) LR, Smart (O) LR, Excellence LR, Excellence LR Knight, and Lounge Edition',
              'Executive & Executive (O) LR: 6 airbags, all 4 disc brakes, dual 26.03 cm screens, Shift by Wire, DATC, 52 standard safety features',
              'Smart (O) LR & Premium: Adds voice-enabled smart panoramic sunroof, V2L, Bose 8-speaker audio & wireless convenience upgrades',
              'Excellence / Excellence LR & Knight: Adds 20 Level 2 ADAS features, 8-way power ventilated front seats, driver memory seat, SVM & BVM (Dashcam on Knight)',
              'Lounge Edition (51.4 kWh LR): Top executive lounge trim adding 29.46 cm (11.6") Rear Seat Entertainment System and 2nd-row wireless charger',
            ],
          },
        ],
      },
    ],
  },
  {
    filename: 'Hyundai_CRETA_N_Line_Brochure.pdf',
    model: 'Hyundai CRETA N Line',
    tagline: 'Performance SUV — 1.5l Turbo GDi, R18 N Alloys & Sporty Cabin',
    pages: [
      {
        title: 'OVERVIEW, ENGINE & PERFORMANCE',
        sections: [
          {
            heading: 'Overview & Dimensions',
            lines: [
              'Model: Hyundai CRETA N Line (Sporty Performance SUV)',
              'Dimensions: Length 4,330 mm, Width 1,790 mm, Height 1,635 mm (with roof rails), Wheelbase 2,610 mm, Fuel tank capacity 50 l',
              'Exterior Styling & Chassis: 215/55 R18 (D=462 mm) diamond cut alloy wheels with N logo, Red brake calipers (front & rear disc brakes), Twin tip muffler',
            ],
          },
          {
            heading: 'Engine & Transmission Specifications',
            lines: [
              '1.5l Turbo GDi Petrol Engine: 4 cylinders, 16 valves, DOHC, 1,482 cc producing 117.5 kW (160 PS) @ 5,500 rpm and 253 Nm torque @ 1,500-3,500 rpm',
              'Acceleration: 0-100 km/h in 8.9 seconds',
              'Transmissions: 6-speed Manual (MT) and 7-speed Dual Clutch Transmission (DCT) with paddle shifters',
              'Drive & Traction Modes: Drive modes (Eco, Normal, Sport) and Traction control modes (Snow, Mud, Sand)',
            ],
          },
        ],
      },
      {
        title: 'SAFETY, INTERIOR, TECHNOLOGY & VARIANTS',
        sections: [
          {
            heading: 'Safety & ADAS',
            lines: [
              '42 standard safety features and 70+ total safety features',
              'Standard Safety: 6 airbags, EPB with auto hold, ESC, VSM, HAC, Highline TPMS, front & rear disc brakes',
              'Hyundai SmartSense Level 2 ADAS (DCT gets Smart Cruise Control with Stop & Go)',
              'Surround View Monitor (SVM) and Blind-Spot View Monitor (BVM)',
            ],
          },
          {
            heading: 'Sporty Interior, Comfort & Technology',
            lines: [
              'Sporty black interiors with athletic red inserts, N logo leatherette seats/steering wheel/gear knob, metal pedals, red ambient lighting',
              'Dual 26.03 cm (10.25") integrated screens, Bose 8-speaker sound system, Hyundai Bluelink (70+ features), Home-to-Car (H2C) with Alexa',
              'Voice-enabled smart panoramic sunroof, Dual-zone auto climate control (DATC), Front row ventilated seats, Electric 8-way driver seat',
              'Front & rear wireless chargers and built-in Dashcam',
            ],
          },
          {
            heading: 'Variants',
            lines: [
              'N10 (6-speed MT): Full N Line sporty exterior/interior package, Bose 8-speaker audio, Dual 26.03 cm displays, Level 2 ADAS, Dashcam, Ventilated seats',
              'N10 (7-speed DCT): Adds paddle shifters, Drive & Traction modes, and Smart Cruise Control with Stop & Go',
            ],
          },
        ],
      },
    ],
  },
  {
    filename: 'Hyundai_CRETA_Brochure.pdf',
    model: 'Hyundai CRETA',
    tagline: 'The Undisputed SUV — Petrol, Diesel & Turbo GDi Powertrains',
    pages: [
      {
        title: 'OVERVIEW & POWERTRAIN SPECIFICATIONS',
        sections: [
          {
            heading: 'Overview & Dimensions',
            lines: [
              'Model: Hyundai CRETA (5-Seater Mid-Size SUV)',
              'Dimensions: Length 4,330 mm, Width 1,790 mm, Height 1,635 mm, Wheelbase 2,610 mm, Fuel tank capacity 50 l',
              'Wheels & Brakes: R16 / R17 / R18 wheel options; Front & rear disc brakes (rear disc standard)',
            ],
          },
          {
            heading: 'Engines & Transmissions',
            lines: [
              '1.5l MPi Petrol Engine: 1,497 cc producing 84.4 kW (115 PS) @ 6,300 rpm and 143.8 Nm @ 4,500 rpm; paired with 6-speed MT & iVT',
              '1.5l U2 CRDi Diesel Engine: 1,493 cc producing 85 kW (116 PS) @ 4,000 rpm and 250 Nm @ 1,500-2,750 rpm; paired with 6-speed MT & 6-speed AT',
              '1.5l Turbo GDi Petrol Engine: 1,482 cc producing 117.5 kW (160 PS) @ 5,500 rpm and 253 Nm @ 1,500-3,500 rpm; paired with 7-speed DCT',
            ],
          },
        ],
      },
      {
        title: 'SAFETY, COMFORT & TECHNOLOGY',
        sections: [
          {
            heading: 'Safety & ADAS',
            lines: [
              '36 standard safety features and 70+ advanced safety features',
              'Standard Safety: 6 airbags, ESC, VSM, HAC, Highline TPMS, and all 4 disc brakes (rear disc standard)',
              'Level 2 ADAS on King, King Knight, and Lounge Edition',
              'Surround View Monitor (SVM) & Blind-Spot View Monitor (BVM) on SX Premium+ trims; Dashcam on S(O)+ trims',
            ],
          },
          {
            heading: 'Comfort & Infotainment Technology',
            lines: [
              'Infotainment: 20.32 cm (8.0") touchscreen on EX to S(O) Knight; Dual 26.03 cm (10.25") screens on SX to Lounge Edition',
              'Audio & Connectivity: Bose 8-speaker sound system (SX Premium+), Hyundai Bluelink (70+ features), Home-to-Car (H2C) with Alexa',
              'Panoramic Sunroof: Smart panoramic sunroof on EX(O) to S(O) Knight; Voice-enabled panoramic sunroof on SX+ trims',
              'Climate & Seating: Dual-zone automatic climate control (DATC) on S(O)+, Front ventilated seats on SX Premium+',
              'Executive & Lounge Features: 8-way power driver & passenger seats, driver memory, passenger walk-in device & front seatback table (King+); 29.46 cm (11.6") Rear Seat Entertainment on Lounge Edition',
            ],
          },
        ],
      },
      {
        title: 'CRETA VARIANTS BREAKDOWN',
        sections: [
          {
            heading: 'CRETA Variants (E to Lounge Edition)',
            lines: [
              'E, EX, EX(O): Core SUV foundation with 6 airbags, rear disc brakes, 20.32 cm (8.0") touchscreen (EX+) and smart panoramic sunroof (EX(O))',
              'S(O) & S(O) Knight: Adds Dual-zone automatic climate control (DATC) and Dashcam',
              'SX & SX Premium: Upgrades to Dual 26.03 cm (10.25") screens, voice-enabled panoramic sunroof, Bose 8-speaker audio, front ventilated seats, SVM & BVM (SX Premium)',
              'King & King Knight: Adds Level 2 ADAS, 8-way power driver & passenger seats, driver memory, passenger walk-in device, and front seatback table',
              'Lounge Edition: Flagship trim adding 29.46 cm (11.6") Rear Seat Entertainment System',
            ],
          },
        ],
      },
    ],
  },
  {
    filename: 'Hyundai_BAYON_Brochure.pdf',
    model: 'Hyundai BAYON',
    tagline: 'All-New Crossover SUV — ccNC by NVIDIA, Level 2 Pro ADAS & 505L Boot',
    pages: [
      {
        title: 'OVERVIEW, ENGINE & DIMENSIONS',
        sections: [
          {
            heading: 'Overview & Dimensions',
            lines: [
              'Model: Hyundai BAYON (All-New Compact Crossover SUV)',
              'Dimensions: Length 4,245 mm, Width 1,810 mm, Height 1,605 mm, Wheelbase 2,600 mm, Fuel tank capacity 43 l',
              'Boot Space: 505 litres (VDA 215 with TMK)',
              'Wheels & Brakes: R16 / R17 (D=436.6 mm) alloy wheels; Rear brakes Drum / Disc (Disc brakes on HX 8 and HX 10)',
            ],
          },
          {
            heading: 'Engine & Transmission',
            lines: [
              '1.5l MPi Petrol Engine: 4 cylinders, 1,497 cc producing 84.4 kW (115 PS) @ 6,300 rpm and 143.8 Nm torque @ 4,500 rpm',
              'Transmissions: 6-speed Manual (MT) and Intelligent Variable Transmission (iVT)',
              'iVT Performance Features: Paddle shifters, Drive mode select, Dash Boost mode, and Sporty drive tech on iVT',
            ],
          },
        ],
      },
      {
        title: 'SAFETY (LEVEL 2 PRO ADAS) & CONNECTED TECH',
        sections: [
          {
            heading: 'Platform Safety & SmartSense Level 2 Pro ADAS',
            lines: [
              'Platform: Global K enhanced platform engineered for 5-star Indian safety standards (internal assessment)',
              '35+ standard safety features and 80+ advanced safety features; 6 airbags standard, ESC, VSM, HAC, Highline TPMS',
              'Dashcam (HX 8, HX 10), Surround View Monitor SVM (HX 8, HX 10), Blind-Spot View Monitor BVM (HX 10)',
              'Hyundai SmartSense Level 2 Pro ADAS Highway Driving Intelligence: 23 features on HX 10 with 12 parking sensors & 3 radars, Highway Driving Assist (HDA), NSCC-Z/C, and Smart Cruise Control (SCC) with Stop & Go on iVT',
            ],
          },
          {
            heading: 'Technology, ccNC & Comfort',
            lines: [
              'Displays: Dual 62.5 cm (12.3" + 12.3") curved panoramic displays on HX 10; 26.03 cm (10.25") ccNC infotainment + 10.66 cm TFT cluster on HX 3 to HX 8',
              'Next-Gen Tech: ccNC navigation accelerated by NVIDIA, Generative AI voice assistant (Perplexity + SoundHound AI), C-OTA updates for up to 19 vehicle controllers',
              'Audio & Connectivity: Bose 8-speaker sound system (HX 10), Wireless Android Auto / Apple CarPlay, Wireless charger, Hyundai Bluelink',
              'Sunroof & Seating Comfort: Electric sunroof (HX 3+, HX 5) or Panoramic sunroof (HX 6, HX 8, HX 10); Front row ventilated seats & 8-way electric driver seat (HX 8, HX 10); 2-step rear reclining seat & 60:40 split (HX 8, HX 10)',
            ],
          },
        ],
      },
      {
        title: 'BAYON VARIANTS (HX 2 TO HX 10)',
        sections: [
          {
            heading: 'BAYON Variant Lineup',
            lines: [
              'HX 2: Entry trim with 1.5l MPi petrol, 6 airbags, 35+ standard safety features, ESC, VSM, HAC, Highline TPMS',
              'HX 3 & HX 3+: Adds 26.03 cm (10.25") ccNC infotainment + 10.66 cm TFT cluster, wireless Android Auto/Apple CarPlay, and electric sunroof (HX 3+)',
              'HX 5 & HX 6: HX 5 includes electric sunroof; HX 6 upgrades to panoramic sunroof and expanded connected convenience',
              'HX 8: Adds rear disc brakes, front row ventilated seats, 8-way electric driver seat, 2-step rear reclining seat, Dashcam, and Surround View Monitor (SVM)',
              'HX 10 (Flagship): Adds Dual 62.5 cm (12.3" + 12.3") curved panoramic displays, Bose 8-speaker sound system, BVM, and Hyundai SmartSense Level 2 Pro ADAS (23 features with 12 parking sensors & 3 radars)',
            ],
          },
        ],
      },
    ],
  },
  {
    filename: 'Hyundai_i20_Brochure.pdf',
    model: 'Hyundai i20',
    tagline: 'Born Magnetic — 1.2l Kappa Petrol Hatchback with Bose Audio & Sunroof',
    pages: [
      {
        title: 'OVERVIEW, ENGINE & DIMENSIONS',
        sections: [
          {
            heading: 'Overview & Dimensions',
            lines: [
              'Model: Hyundai i20 (Premium 5-Seater Hatchback)',
              'Dimensions: Length 3,995 mm, Width 1,775 mm, Height 1,505 mm, Wheelbase 2,580 mm, Fuel tank capacity 37 l',
              'Wheels & Brakes: R14 / R15 / R16 wheel options; Front Disc and Rear Drum brakes',
            ],
          },
          {
            heading: 'Engine & Transmission',
            lines: [
              '1.2l Kappa Petrol Engine: 4 cylinders, 1,197 cc producing 61 kW (83 PS) @ 6,000 rpm with 5-speed Manual (MT) and 64.7 kW (88 PS) @ 6,000 rpm with Intelligent Variable Transmission (iVT)',
              'Torque: 114.7 Nm @ 4,200 rpm',
              'Drive Modes: Normal and Sports drive modes',
            ],
          },
        ],
      },
      {
        title: 'SAFETY, COMFORT, TECHNOLOGY & VARIANTS',
        sections: [
          {
            heading: 'Safety Features',
            lines: [
              '26 standard safety features across the range',
              'Standard Safety: 6 airbags, ABS with EBD, ESC, VSM, HAC, and ISOFIX child seat anchors',
              'Highline TPMS from Magna Executive onwards; Dashcam on Asta(O) iVT & Asta(O) Knight',
            ],
          },
          {
            heading: 'Comfort & Infotainment Technology',
            lines: [
              'Infotainment: 20.32 cm (8") touchscreen (Sportz to Asta) or 26.03 cm (10.25") HD touchscreen with Bluelink (60+ features) & OTA map updates (Asta(O), Asta(O) Knight)',
              'Audio: Bose premium 7-speaker system with sub-woofer on Sportz(O)+ trims',
              'Sunroof & Convenience: Smart electric sunroof (Magna, Sportz(O), Sportz(O) Knight, Asta) and Voice-enabled smart electric sunroof (Asta(O), Asta(O) Knight)',
              'Cabin Comfort: Fully Automatic Temperature Control (FATC), Cruise Control, Wireless charger (Asta+), Rear AC vents, Sliding front armrest, Home-to-Car (H2C) with Alexa',
            ],
          },
          {
            heading: 'i20 Variants (Era to Asta(O) Knight)',
            lines: [
              'Era & Magna Executive: 1.2l Kappa petrol with 6 airbags, 26 standard safety features, ESC/VSM/HAC, and Highline TPMS (Magna Executive+)',
              'Magna & Sportz: Magna adds smart electric sunroof; Sportz adds 20.32 cm (8") touchscreen and FATC/Cruise features',
              'Sportz(O) & Sportz(O) Knight: Adds Bose premium 7-speaker sound system with sub-woofer and smart electric sunroof',
              'Asta, Asta(O) & Asta(O) Knight: Asta adds wireless charger; Asta(O) & Asta(O) Knight add 26.03 cm (10.25") HD touchscreen, Bluelink 60+ features, OTA map updates, voice-enabled smart electric sunroof, and Dashcam (Asta(O) iVT & Asta(O) Knight)',
            ],
          },
        ],
      },
    ],
  },
];

function buildPdfBuffer(spec) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const buffers = [];
    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);

    spec.pages.forEach((page, pageIndex) => {
      if (pageIndex > 0) doc.addPage();

      // Header bar
      doc.rect(0, 0, doc.page.width, 76).fill('#002C5F');
      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(18)
        .text(`${spec.model.toUpperCase()} — OFFICIAL PRODUCT BROCHURE`, 48, 20);
      doc
        .fillColor('#93C5FD')
        .font('Helvetica')
        .fontSize(10)
        .text(`${spec.tagline}  |  Page ${pageIndex + 1} of ${spec.pages.length}`, 48, 46);

      doc.y = 96;
      doc
        .fillColor('#002C5F')
        .font('Helvetica-Bold')
        .fontSize(13)
        .text(page.title);
      doc.moveDown(0.5);

      for (const section of page.sections) {
        doc
          .fillColor('#0F172A')
          .font('Helvetica-Bold')
          .fontSize(11)
          .text(section.heading);
        doc.moveDown(0.25);

        doc.font('Helvetica').fontSize(9.5).fillColor('#334155');
        for (const line of section.lines) {
          doc.text(`• ${line}`, { indent: 8, lineGap: 2 });
        }
        doc.moveDown(0.7);
      }
    });

    doc.end();
  });
}

export async function generateAllSampleBrochures(targetDir = config.sampleBrochuresDir) {
  fs.mkdirSync(targetDir, { recursive: true });

  // Remove stale sample PDFs that are no longer part of the active brochure set
  const expectedFilenames = new Set(BROCHURE_SPECS.map((s) => s.filename));
  for (const existing of fs.readdirSync(targetDir)) {
    if (existing.toLowerCase().endsWith('.pdf') && !expectedFilenames.has(existing)) {
      fs.rmSync(path.join(targetDir, existing), { force: true });
    }
  }

  const generated = [];

  for (const spec of BROCHURE_SPECS) {
    const outPath = path.join(targetDir, spec.filename);
    const pdfBuffer = await buildPdfBuffer(spec);
    fs.writeFileSync(outPath, pdfBuffer);
    generated.push({
      filename: spec.filename,
      model: spec.model,
      filePath: outPath,
      fileSize: pdfBuffer.length,
    });
  }

  return generated;
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  generateAllSampleBrochures()
    .then((files) => {
      console.log('Generated sample Hyundai PDF brochures:');
      for (const f of files) {
        console.log(` - ${f.filename} (${f.model}, ${f.fileSize} bytes)`);
      }
    })
    .catch((err) => {
      console.error('Failed to generate sample brochures:', err);
      process.exit(1);
    });
}
