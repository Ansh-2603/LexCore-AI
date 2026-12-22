export interface IndianStatuteEntry {
  id: string;
  citation: string;
  formerRef?: string;
  title: string;
  actName: string;
  category:
    | 'Constitution'
    | 'Criminal Law (BNS / BNSS / BSA)'
    | 'Contract & Commercial'
    | 'Corporate & Insolvency'
    | 'Privacy & Cyber'
    | 'Dispute Resolution'
    | 'Property & Consumer';
  year: string;
  summary: string;
  keyTakeaways: string[];
  landmarkCases: string[];
}

export const STATUTE_CATEGORIES = [
  'All',
  'Constitution',
  'Criminal Law (BNS / BNSS / BSA)',
  'Contract & Commercial',
  'Corporate & Insolvency',
  'Privacy & Cyber',
  'Dispute Resolution',
  'Property & Consumer',
] as const;

export const INDIAN_STATUTES: IndianStatuteEntry[] = [
  {
    id: 'const-art-14',
    citation: 'Article 14',
    title: 'Equality Before Law & Equal Protection of Laws',
    actName: 'Constitution of India',
    category: 'Constitution',
    year: '1950',
    summary:
      'Guarantees equality before the law and equal protection of the laws within India. Prohibits class legislation while permitting reasonable classification based on intelligible differentia with a rational nexus to the objective.',
    keyTakeaways: [
      'Applies to both citizens and non-citizens within the territory of India.',
      'Bars manifest arbitrariness in both executive action and legislative enactments.',
      'Forms a core pillar of the Basic Structure doctrine.',
    ],
    landmarkCases: ['E.P. Royappa v. State of Tamil Nadu (1974)', 'Maneka Gandhi v. Union of India (1978)', 'Shayara Bano v. Union of India (2017)'],
  },
  {
    id: 'const-art-19',
    citation: 'Article 19(1)(a) & 19(1)(g)',
    title: 'Freedom of Speech, Expression & Trade or Profession',
    actName: 'Constitution of India',
    category: 'Constitution',
    year: '1950',
    summary:
      'Protects six fundamental freedoms available exclusively to Indian citizens, including speech and expression and the right to practice any profession or carry on any occupation, trade, or business, subject to reasonable restrictions under Articles 19(2)–(6).',
    keyTakeaways: [
      'Restrictions must pass the test of reasonableness and proportionality.',
      'Commercial speech and internet access for trade fall within its ambit.',
      'Available only to natural citizens of India, not corporations directly.',
    ],
    landmarkCases: ['Shreya Singhal v. Union of India (2015)', 'Anuradha Bhasin v. Union of India (2020)'],
  },
  {
    id: 'const-art-21',
    citation: 'Article 21',
    title: 'Protection of Life and Personal Liberty',
    actName: 'Constitution of India',
    category: 'Constitution',
    year: '1950',
    summary:
      'No person shall be deprived of life or personal liberty except according to procedure established by law. Procedure must be fair, just, and reasonable—encompassing dignity, privacy, livelihood, and speedy trial.',
    keyTakeaways: [
      'Right to privacy is an intrinsic part of Article 21 and Part III freedoms.',
      'Cannot be suspended even during a Proclamation of Emergency (44th Amendment).',
      'Enables expansive public interest litigation remedies under Articles 32 and 226.',
    ],
    landmarkCases: ['Maneka Gandhi v. Union of India (1978)', 'K.S. Puttaswamy v. Union of India (2017)', 'Olga Tellis v. Bombay Municipal Corporation (1985)'],
  },
  {
    id: 'const-art-32',
    citation: 'Article 32',
    title: 'Right to Constitutional Remedies',
    actName: 'Constitution of India',
    category: 'Constitution',
    year: '1950',
    summary:
      'Empowers citizens to move the Supreme Court directly for enforcement of Fundamental Rights via writs of Habeas Corpus, Mandamus, Prohibition, Quo Warranto, and Certiorari.',
    keyTakeaways: [
      'Described by Dr. B.R. Ambedkar as the heart and soul of the Constitution.',
      'High Courts hold concurrent and wider writ jurisdiction under Article 226.',
      'Part of the unamendable Basic Structure of the Constitution.',
    ],
    landmarkCases: ['Romesh Thappar v. State of Madras (1950)', 'L. Chandra Kumar v. Union of India (1997)'],
  },
  {
    id: 'const-art-226',
    citation: 'Article 226',
    title: 'Power of High Courts to Issue Certain Writs',
    actName: 'Constitution of India',
    category: 'Constitution',
    year: '1950',
    summary:
      'Authorizes High Courts to issue directions, orders, or writs both for enforcing Fundamental Rights and for "any other purpose" where a legal right is infringed within their territorial jurisdiction.',
    keyTakeaways: [
      'Broader scope than Article 32 as it extends to non-fundamental legal rights.',
      'Discretionary remedy; alternative efficacious statutory remedy may be examined.',
      'Applies where cause of action arises wholly or partly within the High Court’s limits.',
    ],
    landmarkCases: ['Whirlpool Corporation v. Registrar of Trade Marks (1998)', 'Radha Krishan Industries v. State of H.P. (2021)'],
  },
  {
    id: 'bns-sec-103',
    citation: 'Section 103, BNS',
    formerRef: 'IPC Sec. 302',
    title: 'Punishment for Murder',
    actName: 'Bharatiya Nyaya Sanhita, 2023',
    category: 'Criminal Law (BNS / BNSS / BSA)',
    year: '2023',
    summary:
      'Prescribes death penalty or imprisonment for life, along with fine, for murder. Sub-section (2) expressly addresses mob lynching committed by a group of five or more persons on protected grounds.',
    keyTakeaways: [
      'Effective from 1 July 2024 replacing the Indian Penal Code, 1860.',
      'Death sentence restricted to the "rarest of rare" doctrine.',
      'Introduces specific statutory punishment for group/mob murder under S. 103(2).',
    ],
    landmarkCases: ['Bachan Singh v. State of Punjab (1980)', 'Machhi Singh v. State of Punjab (1983)'],
  },
  {
    id: 'bns-sec-318',
    citation: 'Section 318, BNS',
    formerRef: 'IPC Sec. 415 / 420',
    title: 'Cheating & Dishonest Inducement of Property',
    actName: 'Bharatiya Nyaya Sanhita, 2023',
    category: 'Criminal Law (BNS / BNSS / BSA)',
    year: '2023',
    summary:
      'Consolidates the definition and graded punishments for cheating. Mere breach of contract does not constitute cheating unless fraudulent or dishonest intention existed at the very inception of the transaction.',
    keyTakeaways: [
      'Courts scrutinize FIRs closely to prevent civil disputes being given criminal colour.',
      'Section 318(4) corresponds to aggravated cheating (formerly IPC 420).',
      'Dishonest inducement must exist at the initial promise stage.',
    ],
    landmarkCases: ['Hridaya Ranjan Prasad Verma v. State of Bihar (2000)', 'Vesa Holdings v. State of Kerala (2015)'],
  },
  {
    id: 'bnss-sec-482',
    citation: 'Section 482, BNSS',
    formerRef: 'CrPC Sec. 438',
    title: 'Direction for Grant of Bail to Person Apprehending Arrest (Anticipatory Bail)',
    actName: 'Bharatiya Nagarik Suraksha Sanhita, 2023',
    category: 'Criminal Law (BNS / BNSS / BSA)',
    year: '2023',
    summary:
      'Allows a Court of Session or High Court to grant pre-arrest bail to a person with a reasonable apprehension of arrest for a non-bailable offence, ensuring liberty against arbitrary detention.',
    keyTakeaways: [
      'Protection need not invariably be limited to a fixed duration.',
      'Courts weigh gravity of accusation, cooperation, antecedents, and flight risk.',
      'Also note statutory bars under certain special enactments (e.g., SC/ST Act).',
    ],
    landmarkCases: ['Gurbaksh Singh Sibbia v. State of Punjab (1980)', 'Sushila Aggarwal v. State (NCT of Delhi) (2020)'],
  },
  {
    id: 'bsa-sec-63',
    citation: 'Section 63, BSA',
    formerRef: 'IEA Sec. 65B',
    title: 'Admissibility of Electronic Records',
    actName: 'Bharatiya Sakshya Adhiniyam, 2023',
    category: 'Criminal Law (BNS / BNSS / BSA)',
    year: '2023',
    summary:
      'Governs admissibility of electronic and digital records as secondary evidence, mandating a prescribed certificate signed by the person in charge of the device and an expert verifying the hash value.',
    keyTakeaways: [
      'Expands coverage to semiconductor memory, smartphones, cloud servers, and emails.',
      'Requires statutory Schedule certificate for secondary electronic copies.',
      'Maintains chain-of-custody and hash integrity focus.',
    ],
    landmarkCases: ['Arjun Panditrao Khotkar v. Kailash Kushanrao Gorantyal (2020)'],
  },
  {
    id: 'ica-sec-10',
    citation: 'Section 10, ICA',
    title: 'What Agreements Are Contracts',
    actName: 'Indian Contract Act, 1872',
    category: 'Contract & Commercial',
    year: '1872',
    summary:
      'Sets out essential conditions for an enforceable contract: free consent, competent parties, lawful consideration, lawful object, and not expressly declared void under law.',
    keyTakeaways: [
      'Oral agreements are valid unless a specific statute mandates writing/registration.',
      'Must be read with Sections 11 (competency) and 14–19 (free consent).',
      'Forms the bedrock for enforceability of commercial contracts and e-agreements.',
    ],
    landmarkCases: ['Mohori Bibee v. Dharmodas Ghose (1903)', 'Satyabrata Ghose v. Mugneeram Bangur (1954)'],
  },
  {
    id: 'ica-sec-27',
    citation: 'Section 27, ICA',
    title: 'Agreement in Restraint of Trade Void',
    actName: 'Indian Contract Act, 1872',
    category: 'Contract & Commercial',
    year: '1872',
    summary:
      'Declares every agreement restraining anyone from exercising a lawful profession, trade, or business void to that extent, with a narrow statutory exception for the sale of goodwill.',
    keyTakeaways: [
      'Post-employment non-compete clauses are generally unenforceable in India.',
      'During-term exclusivity and reasonable confidentiality/NDA obligations remain enforceable.',
      'Major risk clause to flag in Indian employment and consultant agreements.',
    ],
    landmarkCases: ['Percept D’Mark (India) Pvt. Ltd. v. Zaheer Khan (2006)', 'Niranjan Shankar Golikari v. Century Spinning (1967)'],
  },
  {
    id: 'ica-sec-73-74',
    citation: 'Sections 73 & 74, ICA',
    title: 'Compensation for Breach & Liquidated Damages',
    actName: 'Indian Contract Act, 1872',
    category: 'Contract & Commercial',
    year: '1872',
    summary:
      'Section 73 covers unliquidated damages arising naturally from breach (excluding remote/indirect loss). Section 74 caps recovery of pre-agreed penalty/liquidated damages at "reasonable compensation" not exceeding the named sum.',
    keyTakeaways: [
      'Punitive penalties are not automatically awarded even if explicitly written.',
      'Claimant must prove legal injury; genuine pre-estimate is respected where loss is difficult to quantify.',
      'Duty to mitigate loss applies under the Explanation to Section 73.',
    ],
    landmarkCases: ['Fateh Chand v. Balkishan Dass (1963)', 'ONGC Ltd. v. Saw Pipes Ltd. (2003)', 'Kailash Nath Associates v. DDA (2015)'],
  },
  {
    id: 'ni-sec-138',
    citation: 'Section 138, NI Act',
    title: 'Dishonour of Cheque for Insufficiency of Funds',
    actName: 'Negotiable Instruments Act, 1881',
    category: 'Contract & Commercial',
    year: '1881',
    summary:
      'Criminalizes dishonour of a cheque drawn for discharge of a legally enforceable debt or liability when statutory timelines for presentment, 30-day demand notice, and 15-day payment window are strictly followed.',
    keyTakeaways: [
      'Cheque must be presented within validity (3 months from date).',
      'Written demand notice must be sent within 30 days of bank return memo.',
      'Drawer has 15 days to pay; complaint must be filed within 30 days thereafter.',
    ],
    landmarkCases: ['Dashrath Rupsingh Rathod v. State of Maharashtra (2014)', 'M/s Meters and Instruments Pvt. Ltd. v. Kanchan Mehta (2018)'],
  },
  {
    id: 'arb-sec-11',
    citation: 'Section 11, A&C Act',
    title: 'Appointment of Arbitrators & Unilateral Appointment Ban',
    actName: 'Arbitration and Conciliation Act, 1996',
    category: 'Dispute Resolution',
    year: '1996',
    summary:
      'Governs appointment of sole or tribunal arbitrators where agreed procedure fails. Must be read alongside Section 12(5) and the Seventh Schedule, which disqualify interested parties from unilaterally appointing a sole arbitrator.',
    keyTakeaways: [
      'Unilateral sole arbitrator appointment clauses are invalid unless waived post-dispute in writing.',
      'Courts confine Section 11 scrutiny primarily to existence of the arbitration agreement.',
      'Critical check for stamp duty defects following recent Constitutional Bench jurisprudence.',
    ],
    landmarkCases: ['Perkins Eastman Architects v. HSCC (India) Ltd. (2019)', 'Central Organisation for Railway Electrification v. ECI-SPIC-SMO-MCML (2024)'],
  },
  {
    id: 'arb-sec-34',
    citation: 'Section 34, A&C Act',
    title: 'Application for Setting Aside Arbitral Award',
    actName: 'Arbitration and Conciliation Act, 1996',
    category: 'Dispute Resolution',
    year: '1996',
    summary:
      'Provides narrow statutory grounds for challenging a domestic arbitral award—incapacity, invalid agreement, natural justice denial, excess of jurisdiction, conflict with public policy, or patent illegality.',
    keyTakeaways: [
      'Strict filing window: 3 months + extendable up to 30 days (not beyond).',
      'Courts cannot re-appreciate evidence or sit in appeal on merits.',
      'Patent illegality ground applies only to domestic arbitrations, not international commercial awards.',
    ],
    landmarkCases: ['Associate Builders v. DDA (2015)', 'Ssangyong Engineering & Construction Co. v. NHAI (2019)'],
  },
  {
    id: 'dpdp-sec-6',
    citation: 'Sections 4–8, DPDP Act',
    title: 'Notice, Consent & Data Fiduciary Obligations',
    actName: 'Digital Personal Data Protection Act, 2023',
    category: 'Privacy & Cyber',
    year: '2023',
    summary:
      'Establishes India’s comprehensive framework for processing digital personal data. Requires free, specific, informed, unconditional, and unambiguous consent accompanied by an itemized notice in English or Eighth Schedule languages.',
    keyTakeaways: [
      'Grants Data Principals rights to access, correction, erasure, and grievance redressal.',
      'Mandates reasonable security safeguards and breach notification to Board and affected individuals.',
      'Penalties for significant security safeguard failures can reach INR 250 crore.',
    ],
    landmarkCases: ['K.S. Puttaswamy v. Union of India (2017) — Constitutional Privacy Foundation'],
  },
  {
    id: 'it-sec-43a-79',
    citation: 'Sections 43A & 79, IT Act',
    title: 'Cyber Compensation & Intermediary Safe Harbour',
    actName: 'Information Technology Act, 2000',
    category: 'Privacy & Cyber',
    year: '2000',
    summary:
      'Section 79 provides conditional safe harbour exemption to online intermediaries hosting third-party content, provided they observe due diligence under the IT Rules 2021 and act upon actual knowledge (court order/government notice).',
    keyTakeaways: [
      'Intermediaries lose protection if they initiate, select receiver, or modify transmission.',
      'Requires Grievance Officer disclosure and timely takedown compliance.',
      'Section 43A transitions into the DPDP Act 2023 regime upon full enforcement.',
    ],
    landmarkCases: ['Shreya Singhal v. Union of India (2015)'],
  },
  {
    id: 'ibc-sec-7-9',
    citation: 'Sections 7, 8 & 9, IBC',
    title: 'Initiation of Corporate Insolvency Resolution Process (CIRP)',
    actName: 'Insolvency and Bankruptcy Code, 2016',
    category: 'Corporate & Insolvency',
    year: '2016',
    summary:
      'Empowers financial creditors (S. 7) and operational creditors (S. 8–9) to trigger CIRP before NCLT upon default of INR 1 crore or more. Operational claims fail if a bona fide pre-existing dispute is raised.',
    keyTakeaways: [
      'Minimum default threshold is INR 1 crore (notified in March 2020).',
      'Operational creditors must deliver a mandatory 10-day statutory demand notice.',
      'Triggers a moratorium under Section 14 halting parallel recovery suits.',
    ],
    landmarkCases: ['Innoventive Industries Ltd. v. ICICI Bank (2017)', 'Mobilox Innovations Pvt. Ltd. v. Kirusa Software (2017)'],
  },
  {
    id: 'comp-sec-166',
    citation: 'Section 166, Companies Act',
    title: 'Fiduciary Duties of Directors',
    actName: 'Companies Act, 2013',
    category: 'Corporate & Insolvency',
    year: '2013',
    summary:
      'Codifies duties of directors to act in good faith to promote the objects of the company for the benefit of its members, employees, community, and environment, exercising reasonable care, skill, and independent judgment.',
    keyTakeaways: [
      'Prohibits direct or indirect conflict of interest and undue gain.',
      'Bars assignment of directorship office.',
      'Breach attracts fine and disgorgement of undue advantage.',
    ],
    landmarkCases: ['Tata Consultancy Services Ltd. v. Cyrus Investments Pvt. Ltd. (2021)'],
  },
  {
    id: 'cpa-sec-35',
    citation: 'Section 35, CPA',
    title: 'Consumer Complaint Filing & Pecuniary Jurisdiction',
    actName: 'Consumer Protection Act, 2019',
    category: 'Property & Consumer',
    year: '2019',
    summary:
      'Enables consumers to file complaints electronically or locally where the complainant resides or works for gain against unfair trade practices, defective goods, or deficient services, including e-commerce platforms.',
    keyTakeaways: [
      'District Commission handles claims based on value paid up to INR 50 lakh.',
      'State Commission handles INR 50 lakh to INR 2 crore; National Commission above INR 2 crore.',
      'Two-year limitation period from cause of action (condonable for sufficient cause).',
    ],
    landmarkCases: ['Experion Developers Pvt. Ltd. v. Sushma Ashok Shiroor (2022)'],
  },
  {
    id: 'tpa-sec-106',
    citation: 'Section 106, TPA',
    title: 'Duration & Termination Notice of Leases',
    actName: 'Transfer of Property Act, 1882',
    category: 'Property & Consumer',
    year: '1882',
    summary:
      'In the absence of a written contract or local usage, leases for agricultural/manufacturing purposes run year-to-year (6 months’ notice to terminate), and all other leases run month-to-month (15 days’ notice).',
    keyTakeaways: [
      'Leases exceeding 11 months or reserving yearly rent require compulsory registration under Section 17, Registration Act.',
      'Unregistered lease deeds are inadmissible to prove term, though usable for collateral purposes.',
      'State Rent Control Acts may override eviction rules for protected tenancies.',
    ],
    landmarkCases: ['Anthony v. K.C. Ittoop & Sons (2000)', 'Park Street Properties v. Dipak Kumar Singh (2016)'],
  },
];

export const DRAFT_TEMPLATES = [
  {
    id: 'legal-notice-recovery',
    label: 'Legal Notice — Payment Recovery / Breach',
    description: 'Formal demand notice for unpaid invoices, breach of contract, or outstanding dues under Indian law.',
    defaultJurisdiction: 'Mumbai, Maharashtra',
  },
  {
    id: 'ni-138-notice',
    label: 'Section 138 NI Act — Cheque Bounce Notice',
    description: 'Statutory 15-day demand notice following cheque dishonour under the Negotiable Instruments Act, 1881.',
    defaultJurisdiction: 'New Delhi, India',
  },
  {
    id: 'nda-mutual',
    label: 'Mutual Non-Disclosure Agreement (NDA)',
    description: 'Balanced bilateral confidentiality agreement aligned with Indian Contract Act, 1872 and DPDP Act.',
    defaultJurisdiction: 'Bengaluru, Karnataka',
  },
  {
    id: 'leave-and-license',
    label: 'Residential Leave & License / Lease Agreement',
    description: '11-month tenancy format with security deposit, lock-in, notice, and maintenance provisions.',
    defaultJurisdiction: 'Pune, Maharashtra',
  },
  {
    id: 'employment-agreement',
    label: 'Employment Agreement & IP Assignment',
    description: 'Indian employment terms avoiding unenforceable post-term non-competes under Section 27 ICA.',
    defaultJurisdiction: 'Hyderabad, Telangana',
  },
  {
    id: 'consumer-complaint',
    label: 'Consumer Complaint (CPA 2019)',
    description: 'Draft complaint before the District Consumer Disputes Redressal Commission for deficiency in service.',
    defaultJurisdiction: 'Chennai, Tamil Nadu',
  },
  {
    id: 'rti-application',
    label: 'RTI Application (Section 6, RTI Act 2005)',
    description: 'Concise public information request addressed to the Central or State Public Information Officer.',
    defaultJurisdiction: 'New Delhi, India',
  },
  {
    id: 'cease-desist',
    label: 'Cease & Desist Notice (IP / Defamation)',
    description: 'Notice addressing unauthorized trademark/copyright use or defamatory digital publication.',
    defaultJurisdiction: 'New Delhi, India',
  },
] as const;
