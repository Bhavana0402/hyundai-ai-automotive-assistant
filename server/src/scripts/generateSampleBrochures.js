import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { config } from '../config.js';

const BROCHURE_SPECS = [
  {
    filename: 'Hyundai_Alcazar_Brochure.pdf',
    model: 'Hyundai Alcazar',
    tagline: '6 & 7-Seater Premium Family SUV — Bold, Spacious & Feature-Rich',
    pages: [
      {
        title: 'OVERVIEW & POWERTRAIN SPECIFICATIONS',
        sections: [
          {
            heading: 'Overview & Positioning',
            lines: [
              'Model: Hyundai Alcazar (3-Row Premium Family SUV)',
              'Seating Configurations: 6-Seater (with 2nd-row captain seats & floor console) and 7-Seater (with 60:40 split bench)',
              'Wheelbase: 2,760 mm (longest-in-segment wheelbase for generous 2nd & 3rd row legroom)',
              'Boot Space: 180 litres with all 3 rows up; expands to 579 litres with 3rd row folded',
              'Ground Clearance: 200 mm unladen; Fuel Tank Capacity: 50 litres',
            ],
          },
          {
            heading: 'Engine & Performance Specifications',
            lines: [
              '1.5L Turbo GDi Petrol Engine: 1,482 cc, 4-cylinder Turbocharged Petrol producing 160 PS (117.5 kW) @ 5,500 rpm and 253 Nm torque @ 1,500–3,500 rpm',
              '1.5L Turbo GDi Transmissions: 6-Speed Manual (MT) and 7-Speed Dual Clutch Transmission (7DCT) with paddle shifters',
              '1.5L U2 CRDi Diesel Engine: 1,493 cc, 4-cylinder Diesel producing 116 PS (85 kW) @ 4,000 rpm and 250 Nm torque @ 1,500–2,750 rpm',
              '1.5L CRDi Diesel Transmissions: 6-Speed Manual (MT) and 6-Speed Torque Converter Automatic (AT)',
              'Drive & Traction Modes: Eco, Normal, Sport drive modes plus Snow, Mud, and Sand traction control modes (AT/DCT)',
              'Suspension & Brakes: McPherson Strut front, Coupled Torsion Beam Axle rear, All-4 Disc Brakes standard',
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
              'Standard Safety Suite: 6 Airbags (Front, Side, Curtain), ABS with EBD, Electronic Stability Control (ESC), Vehicle Stability Management (VSM), Hill-Start Assist Control (HAC)',
              'All-4 Disc Brakes, Highline Tyre Pressure Monitoring System (TPMS), ISOFIX child seat anchors, Emergency Stop Signal (ESS)',
              'Level 2 ADAS (19 features on Platinum & Signature): Forward Collision-Avoidance Assist (Car, Pedestrian, Cycle, Junction Turning), Smart Cruise Control with Stop & Go, Lane Keeping Assist, Lane Following Assist, Blind-Spot Collision-Avoidance Assist, Rear Cross-Traffic Collision-Avoidance Assist, Safe Exit Warning, High Beam Assist',
              'Surround View Monitor (360-degree camera) and Blind-Spot View Monitor (BVM) in digital cluster',
            ],
          },
          {
            heading: 'Comfort & Interior Convenience',
            lines: [
              'Voice-Enabled Smart Panoramic Sunroof with one-touch open/close',
              'Ventilated Front Seats AND 2nd-Row Ventilated Captain Seats (6-seater Signature/Platinum)',
              'Dual-Zone Automatic Climate Control (DATC) with dedicated 2nd & 3rd row AC vents and blower control',
              '8-Way Power Driver & Front Passenger Seats with driver memory function and Boss Mode (electric tumble/slide)',
              'Winged 2nd-row headrests, thigh cushion extension (6-seater), 2nd-row wireless charger, foldable seatback tables with cupholders, rear window sunshades',
            ],
          },
          {
            heading: 'Technology & Infotainment',
            lines: [
              'Dual 10.25-inch Integrated Curvilinear Screens (10.25-inch HD Touchscreen Infotainment + 10.25-inch Full Digital Instrument Cluster)',
              'Bose Premium 8-Speaker Sound System with central speaker and subwoofer',
              'Hyundai Bluelink Connected Car Technology (70+ features, OTA updates, remote engine start/climate, digital key via NFC smartphone/smartwatch)',
              'Front & 2nd-row wireless smartphone charging pads, Android Auto & Apple CarPlay, Type-C USB fast chargers across all 3 rows',
            ],
          },
        ],
      },
      {
        title: 'HYUNDAI ALCAZAR VARIANTS COMPARISON',
        sections: [
          {
            heading: 'Alcazar Variant Lineup (Executive, Prestige, Platinum, Signature)',
            lines: [
              'Executive Variant (Base): 7-Seater only; 1.5L Turbo Petrol MT or 1.5L Diesel MT; 6 Airbags, ESC, HAC, All-4 Disc Brakes, 17-inch alloy wheels, LED headlamps & DRLs, Dual-zone climate control, 2nd & 3rd row AC vents, Cruise control, Push-button start',
              'Prestige Variant (Mid): 7-Seater; Adds Panoramic Sunroof, 10.25-inch Touchscreen Navigation with Bluelink, 10.25-inch Digital Cluster, Wireless Charger, Rear window sunshades, Roof rails, Available in Petrol MT & Diesel MT',
              'Platinum Variant (Upper-Mid): 6-Seater & 7-Seater options; Adds Level 2 ADAS (19 features), 360-degree Surround View Monitor, Blind-Spot View Monitor, Bose 8-speaker audio, 18-inch diamond-cut alloys, 8-way power driver seat, Ventilated front seats, 7DCT & 6AT automatic options',
              'Signature Variant (Top-Spec): 6-Seater & 7-Seater options; Adds 2nd-row ventilated captain seats (6-seater), 8-way power passenger seat with Boss Mode, Driver seat memory, Dual-tone noble brown & haze navy leatherette upholstery, Digital Key (NFC), Front & 2nd-row wireless chargers, Magnetic pad & rain-sensing wipers',
            ],
          },
        ],
      },
    ],
  },
  {
    filename: 'Hyundai_Creta_Brochure.pdf',
    model: 'Hyundai Creta',
    tagline: 'Undisputed 5-Seater Mid-Size SUV — Urban Agility & Everyday Versatility',
    pages: [
      {
        title: 'OVERVIEW & POWERTRAIN SPECIFICATIONS',
        sections: [
          {
            heading: 'Overview & Positioning',
            lines: [
              'Model: Hyundai Creta (5-Seater Mid-Size SUV)',
              'Seating Capacity: 5-Seater with 60:40 split rear seats and 2-step rear seat recline',
              'Wheelbase: 2,610 mm (compact urban footprint compared to 3-row SUVs); Boot Space: 433 litres',
              'Ground Clearance: 190 mm; Fuel Tank Capacity: 50 litres',
            ],
          },
          {
            heading: 'Engine & Performance Specifications',
            lines: [
              '1.5L MPi Naturally Aspirated Petrol Engine: 1,497 cc, 4-cylinder Petrol producing 115 PS (84.4 kW) @ 6,300 rpm and 143.8 Nm torque @ 4,500 rpm (6MT & IVT CVT Automatic)',
              '1.5L Turbo GDi Petrol Engine: 1,482 cc, 4-cylinder Turbo Petrol producing 160 PS (117.5 kW) @ 5,500 rpm and 253 Nm torque @ 1,500–3,500 rpm (7-Speed DCT Automatic only)',
              '1.5L U2 CRDi Diesel Engine: 1,493 cc, 4-cylinder Diesel producing 116 PS (85 kW) @ 4,000 rpm and 250 Nm torque @ 1,500–2,750 rpm (6MT & 6-Speed Torque Converter AT)',
              'Claimed Fuel Efficiency (ARAI): 1.5 MPi MT 17.4 km/l, 1.5 MPi IVT 17.7 km/l, 1.5 Turbo 7DCT 18.4 km/l, 1.5 Diesel MT 21.8 km/l, 1.5 Diesel AT 19.1 km/l',
              'Drive & Traction Modes: Eco, Normal, Sport drive modes and Snow, Mud, Sand traction modes on automatic variants',
            ],
          },
        ],
      },
      {
        title: 'SAFETY, COMFORT, TECHNOLOGY & VARIANTS',
        sections: [
          {
            heading: 'Safety & ADAS (Hyundai SmartSense)',
            lines: [
              'Standard Safety Suite across all trims: 6 Airbags, ABS with EBD, ESC, VSM, Hill-Start Assist Control (HAC), All-4 Disc Brakes, Highline TPMS, ISOFIX',
              'Level 2 ADAS (19 features on SX Tech & SX(O)): Forward Collision-Avoidance Assist, Smart Cruise Control with Stop & Go, Lane Keeping & Following Assist, Blind-Spot Collision-Avoidance, Rear Cross-Traffic Alert',
              '360-degree Surround View Monitor, Blind-Spot View Monitor, Front & Rear Parking Sensors, Electrochromic IRVM with Telematics switches',
            ],
          },
          {
            heading: 'Comfort & Technology',
            lines: [
              'Voice-Enabled Smart Panoramic Sunroof, Dual-Zone Automatic Climate Control (DATC), Front Ventilated Seats, 8-Way Power Driver Seat',
              'Dual 10.25-inch Curvilinear Screens (Infotainment + Digital Cluster), Bose 8-Speaker Premium Sound System, Hyundai Bluelink (70+ connected features), Wireless Phone Charger, Rear Window Sunshade',
              'Note: Creta seats 5 passengers with a larger 433L boot behind the 2nd row, whereas 3-row SUVs add 6/7 seating and 2nd-row captain seat ventilation',
            ],
          },
          {
            heading: 'Creta Variant Summary',
            lines: [
              'Variants: E, EX, S, S(O), SX, SX Tech, and SX(O)',
              'E & EX: Entry 1.5 MPi Petrol / Diesel MT with 6 Airbags, ESC, All-4 Disc Brakes, 8-inch touchscreen (EX)',
              'S & S(O): Adds LED headlamps, Cruise Control, Rear Camera, Panoramic Sunroof & Dual-Zone AC (S(O)), IVT/AT options',
              'SX, SX Tech & SX(O): Adds 10.25-inch Dual Screens, Bose 8-speaker audio, Level 2 ADAS, 360-degree camera, Ventilated front seats, 1.5 Turbo 7DCT exclusive on SX(O)',
            ],
          },
        ],
      },
    ],
  },
  {
    filename: 'Hyundai_i20_Brochure.pdf',
    model: 'Hyundai i20',
    tagline: 'Born Magnetic — Premium Hatchback with Sporty Styling & High-Tech Cabin',
    pages: [
      {
        title: 'OVERVIEW, ENGINE & PERFORMANCE',
        sections: [
          {
            heading: 'Overview & Positioning',
            lines: [
              'Model: Hyundai i20 (5-Seater Premium Hatchback)',
              'Body Style & Dimensions: 5-door Hatchback, Length 3,995 mm, Width 1,775 mm, Wheelbase 2,580 mm',
              'Boot Space: 311 litres (flexible hatchback cargo loading with parcel tray)',
              'Ideal Customer Profile: Young professionals, urban commuters, and small families wanting sporty design, wide cabin space, premium tech (Bose audio, sunroof), and smooth IVT automatic convenience in city traffic',
            ],
          },
          {
            heading: 'Engine & Performance Specifications',
            lines: [
              '1.2L Kappa Petrol Engine: 1,197 cc, 4-cylinder Naturally Aspirated Petrol',
              'Power Output: 83 PS (61 kW) @ 6,000 rpm with 5-Speed Manual (MT); 88 PS (64.7 kW) @ 6,000 rpm with Intelligent Variable Transmission (IVT Automatic)',
              'Torque Output: 114.7 Nm @ 4,200 rpm',
              'Claimed Fuel Efficiency (ARAI): ~20.0 km/l (MT) and ~19.65 km/l (IVT)',
              'Handling & Dynamics: Wide 1,775 mm stance for confident highway stability and sharp urban cornering; turning radius 5.2 m',
            ],
          },
        ],
      },
      {
        title: 'SAFETY, COMFORT, TECHNOLOGY & VARIANTS',
        sections: [
          {
            heading: 'Safety & Driver Assistance',
            lines: [
              'Standard Safety Across All Trims: 6 Airbags, ABS with EBD, Electronic Stability Control (ESC), Vehicle Stability Management (VSM), Hill-Start Assist Control (HAC), Rear Parking Sensors',
              'Higher Trims: Tyre Pressure Monitoring System (Highline TPMS), Rear View Camera with dynamic guidelines, Automatic Headlamps, Headlamp Escort Function',
              'Note: Hyundai i20 does not offer Level 2 ADAS in standard trims (ADAS is reserved for higher SUVs like Creta/Alcazar)',
            ],
          },
          {
            heading: 'Comfort & Technology',
            lines: [
              '10.25-inch HD Touchscreen Infotainment & Navigation with Bluelink Connected Car (60+ features) and OTA map updates (Asta / Asta(O))',
              'Bose Premium 7-Speaker Sound System with subwoofer (Asta(O))',
              'Electric Sunroof (voice-enabled on Asta(O)), Ambient Lighting (Blue), Wireless Phone Charger, Rear AC Vents, Front Sliding Armrest, Leatherette-wrapped steering wheel',
              'Digital Instrument Cluster with TFT Multi-Information Display, Cruise Control, Push-Button Start/Stop with Smart Key',
            ],
          },
          {
            heading: 'i20 Variants Summary',
            lines: [
              'Era (Base): 1.2L Petrol MT, 6 Airbags, ESC, HAC, Digital Cluster',
              'Magna: Adds 8-inch touchscreen (wired CarPlay/Android Auto), Rear AC vents, LED DRLs',
              'Sportz: Adds 16-inch styled wheels, Cruise Control, Automatic Climate Control, Electric Folding ORVMs, IVT Automatic option',
              'Asta & Asta(O): Adds 10.25-inch Touchscreen with Bluelink, Bose 7-speaker audio, Electric Sunroof, LED Headlamps, Wireless Charger, 16-inch diamond-cut alloys',
            ],
          },
        ],
      },
    ],
  },
  {
    filename: 'Hyundai_Aura_Brochure.pdf',
    model: 'Hyundai Aura',
    tagline: 'Sense the Joy of Driving — Practical, Fuel-Efficient Compact Sedan',
    pages: [
      {
        title: 'OVERVIEW, ENGINE & PERFORMANCE',
        sections: [
          {
            heading: 'Overview & Positioning',
            lines: [
              'Model: Hyundai Aura (5-Seater Compact Sedan)',
              'Body Style & Dimensions: 4-door Sedan, Length 3,995 mm, Width 1,680 mm, Wheelbase 2,450 mm',
              'Boot Space: 402 litres (large enclosed sedan trunk, 91 litres larger than the i20 hatchback, ideal for family luggage & airport trips)',
              'Ideal Customer Profile: Value-conscious families, daily long-distance commuters (with Hy-CNG option), and buyers preferring a separate 402L sedan boot, higher fuel economy, and easier narrow-lane parking (1,680 mm width)',
            ],
          },
          {
            heading: 'Engine & Performance Specifications',
            lines: [
              '1.2L Kappa Petrol Engine: 1,197 cc, 4-cylinder Petrol producing 83 PS (61 kW) @ 6,000 rpm and 113.8 Nm torque @ 4,000 rpm',
              'Petrol Transmissions: 5-Speed Manual (MT) and 5-Speed Automated Manual Transmission (Smart Auto AMT)',
              '1.2L Bi-Fuel (Petrol + Factory-Fitted Hy-CNG): Produces 69 PS @ 6,000 rpm and 95.2 Nm torque @ 4,000 rpm in CNG mode (5-Speed MT)',
              'Claimed Fuel Efficiency (ARAI): ~20.5 km/l (Petrol MT), ~20.1 km/l (Petrol AMT), and ~28.4 km/kg (CNG)',
              'Note: Aura offers Factory-Fitted CNG and budget-friendly AMT, whereas i20 offers a smoother IVT CVT automatic and wider cabin',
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
              'Standard Safety: 4 Airbags standard on base E trim; 6 Airbags standard from S trim onwards (up to 6 Airbags across range)',
              'ABS with EBD, Electronic Stability Control (ESC), Vehicle Stability Management (VSM), Hill-Start Assist Control (HAC) on AMT & higher trims',
              'Highline Tyre Pressure Monitoring System (TPMS), ISOFIX child seat anchors, Rear View Camera with static guidelines, Day/Night IRVM',
            ],
          },
          {
            heading: 'Comfort & Technology',
            lines: [
              '8-inch Touchscreen Display Audio with Smartphone Connectivity (Apple CarPlay & Android Auto) and Voice Recognition',
              'Wireless Phone Charger, Cruise Control, Automatic Climate Control, Rear AC Vents, Rear Center Armrest with Cupholders, Cooled Glovebox',
              'Footwell Lighting, Satin-bronze/silver interior accents, Type-C fast USB charger, Smart Key with Push-Button Start (SX / SX(O))',
              'Note: Aura does not offer an electric sunroof, Bose sound system, or 10.25-inch Bluelink screen (those premium tech features distinguish the Hyundai i20)',
            ],
          },
          {
            heading: 'Aura Variants Summary',
            lines: [
              'E (Base): 1.2L Petrol MT, Front & Rear Power Windows, ABS with EBD, 4 Airbags',
              'S: Adds 6 Airbags, ESC, HAC, Rear AC vents, LED DRLs, Available in Petrol MT, AMT, and Hy-CNG',
              'SX: Adds 8-inch Touchscreen, Rear Camera, Push-button Start, 15-inch diamond-cut alloys, Cruise Control',
              'SX(O) / SX+: Adds Wireless Phone Charger, Automatic Climate Control, Leather-wrapped steering wheel, AMT option on SX+',
            ],
          },
        ],
      },
    ],
  },
];

function buildPdfBuffer(spec) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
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
