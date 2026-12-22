export interface ConstitutionArticle {
  id: string;
  articleNumber: string;
  part: string;
  title: string;
  articleText: string;
  plainEnglish: string;
  fundamentalRightsImpact: string;
  landmarkCases: Array<{
    caseName: string;
    year: string;
    principle: string;
  }>;
  keywords: string[];
}

export interface LawCrossReference {
  id: string;
  pair: 'IPC ↔ BNS' | 'CrPC ↔ BNSS' | 'IEA ↔ BSA';
  offenceOrTopic: string;
  oldSection: string;
  newSection: string;
  keyChanges: string;
  punishmentOrProcedure: string;
  keywords: string[];
}

export const CONSTITUTION_PARTS = [
  'All Parts',
  'Part III — Fundamental Rights',
  'Part IV — DPSP & Duties',
  'Part V — Union Judiciary',
  'Part VI — High Courts',
  'Part XII & XX — Property & Amendments',
] as const;

export const CONSTITUTION_ARTICLES: ConstitutionArticle[] = [
  {
    id: 'const-art-12',
    articleNumber: 'Article 12',
    part: 'Part III — Fundamental Rights',
    title: 'Definition of "State"',
    articleText:
      'Unless the context otherwise requires, "the State" includes the Government and Parliament of India and the Government and the Legislature of each of the States and all local or other authorities within the territory of India or under the control of the Government of India.',
    plainEnglish:
      'Defines which public bodies, statutory corporations, universities, and government-controlled agencies are legally bound to respect Fundamental Rights and can be challenged through writ petitions.',
    fundamentalRightsImpact:
      'Threshold gateway for enforcing all Part III Fundamental Rights. Determines whether a citizen can move the Supreme Court (Art. 32) or High Court (Art. 226) against a specific entity.',
    landmarkCases: [
      {
        caseName: 'R.D. Shetty v. International Airport Authority of India',
        year: '1979',
        principle: 'Established the instrumentality/agency test for identifying "other authorities" under Article 12.',
      },
      {
        caseName: 'Pradeep Kumar Biswas v. Indian Institute of Chemical Biology',
        year: '2002',
        principle: 'Seven-judge bench formulated the financially, functionally, and administratively pervasive control test.',
      },
    ],
    keywords: ['state', 'definition', 'other authorities', 'public body', 'psu', 'writ'],
  },
  {
    id: 'const-art-13',
    articleNumber: 'Article 13',
    part: 'Part III — Fundamental Rights',
    title: 'Laws Inconsistent with Fundamental Rights',
    articleText:
      'All laws in force in the territory of India immediately before the commencement of this Constitution, insofar as they are inconsistent with the provisions of Part III, shall, to the extent of such inconsistency, be void. The State shall not make any law which takes away or abridges the rights conferred by this Part.',
    plainEnglish:
      'Empowers courts to strike down pre-constitutional and post-constitutional statutes, ordinances, rules, or notifications that violate Fundamental Rights.',
    fundamentalRightsImpact:
      'Provides the constitutional foundation for Judicial Review in India, protecting every Fundamental Right from legislative overreach.',
    landmarkCases: [
      {
        caseName: 'State of Gujarat v. Shri Ambica Mills',
        year: '1974',
        principle: 'Clarified the Doctrine of Eclipse for pre-constitutional laws inconsistent with Fundamental Rights.',
      },
      {
        caseName: 'Kesavananda Bharati v. State of Kerala',
        year: '1973',
        principle: 'Held that constitutional amendments cannot destroy the Basic Structure of the Constitution.',
      },
    ],
    keywords: ['judicial review', 'void', 'eclipse', 'severability', 'unconstitutional'],
  },
  {
    id: 'const-art-14',
    articleNumber: 'Article 14',
    part: 'Part III — Fundamental Rights',
    title: 'Equality Before Law & Equal Protection of the Laws',
    articleText:
      'The State shall not deny to any person equality before the law or the equal protection of the laws within the territory of India.',
    plainEnglish:
      'Requires that equals be treated equally and prohibits arbitrary, irrational, or discriminatory government action. Reasonable classification is permitted only if based on intelligible differentia with a rational nexus to the objective.',
    fundamentalRightsImpact:
      'Applies to both citizens and non-citizens. Grounds challenges against arbitrary tenders, service rules, tax levies, and manifestly arbitrary statutes.',
    landmarkCases: [
      {
        caseName: 'E.P. Royappa v. State of Tamil Nadu',
        year: '1974',
        principle: 'Equality is antithetic to arbitrariness; arbitrary State action violates Article 14.',
      },
      {
        caseName: 'Shayara Bano v. Union of India',
        year: '2017',
        principle: 'Recognized manifest arbitrariness as a ground to invalidate plenary legislation.',
      },
    ],
    keywords: ['equality', 'arbitrariness', 'classification', 'discrimination', 'non-citizen'],
  },
  {
    id: 'const-art-15',
    articleNumber: 'Article 15',
    part: 'Part III — Fundamental Rights',
    title: 'Prohibition of Discrimination on Specific Grounds',
    articleText:
      'The State shall not discriminate against any citizen on grounds only of religion, race, caste, sex, place of birth or any of them. Nothing in this article prevents special provisions for women, children, socially and educationally backward classes, Scheduled Castes, Scheduled Tribes, or economically weaker sections.',
    plainEnglish:
      'Protects Indian citizens from State discrimination on core identity grounds while constitutionally authorizing affirmative action and targeted welfare protections.',
    fundamentalRightsImpact:
      'Available exclusively to Indian citizens. Directly protects access to public places, educational institutions, and equitable social policy.',
    landmarkCases: [
      {
        caseName: 'Navtej Singh Johar v. Union of India',
        year: '2018',
        principle: 'Sex discrimination encompasses sexual orientation; decriminalized consensual same-sex acts among adults.',
      },
      {
        caseName: 'Janhit Abhiyan v. Union of India',
        year: '2022',
        principle: 'Upheld the 103rd Amendment introducing EWS reservation under Articles 15(6) and 16(6).',
      },
    ],
    keywords: ['discrimination', 'reservation', 'affirmative action', 'ews', 'caste', 'sex'],
  },
  {
    id: 'const-art-19',
    articleNumber: 'Article 19',
    part: 'Part III — Fundamental Rights',
    title: 'Protection of Certain Rights Regarding Freedom of Speech, etc.',
    articleText:
      'All citizens shall have the right: (a) to freedom of speech and expression; (b) to assemble peaceably and without arms; (c) to form associations, unions or co-operative societies; (d) to move freely throughout India; (e) to reside and settle in any part of India; and (g) to practise any profession, or carry on any occupation, trade or business—subject to reasonable restrictions under clauses (2) to (6).',
    plainEnglish:
      'Safeguards six core democratic and economic freedoms for Indian citizens. Government curbs must fit strictly within enumerated grounds (e.g., sovereignty, public order, decency, defamation) and pass proportionality.',
    fundamentalRightsImpact:
      'Anchors press freedom, online expression, peaceful protest, trade union rights, commercial freedom, and access to the internet for expression and business.',
    landmarkCases: [
      {
        caseName: 'Shreya Singhal v. Union of India',
        year: '2015',
        principle: 'Struck down Section 66A of the IT Act as vague and overbroad, chilling free speech.',
      },
      {
        caseName: 'Anuradha Bhasin v. Union of India',
        year: '2020',
        principle: 'Freedom of speech and trade via the internet is protected under Articles 19(1)(a) and 19(1)(g).',
      },
    ],
    keywords: ['free speech', 'expression', 'trade', 'internet', 'protest', 'association', 'press'],
  },
  {
    id: 'const-art-20',
    articleNumber: 'Article 20',
    part: 'Part III — Fundamental Rights',
    title: 'Protection in Respect of Conviction for Offences',
    articleText:
      'No person shall be convicted of any offence except for violation of a law in force at the time of the act (ex post facto protection), nor prosecuted and punished for the same offence more than once (double jeopardy), nor compelled to be a witness against himself (protection against self-incrimination).',
    plainEnglish:
      'Provides three non-derogable criminal defense shields: no retroactive criminal punishment, no twice-punished trials for the same offence, and no forced self-incriminating testimony.',
    fundamentalRightsImpact:
      'Cannot be suspended even during a National Emergency (44th Amendment). Protects accused individuals during police interrogation, narco-analysis, and trials.',
    landmarkCases: [
      {
        caseName: 'Selvi v. State of Karnataka',
        year: '2010',
        principle: 'Involuntary narco-analysis, polygraph, and brain-mapping violate Article 20(3) and Article 21.',
      },
      {
        caseName: 'State of Bombay v. Kathi Kalu Oghad',
        year: '1961',
        principle: 'Distinguished testimonial compulsion from physical specimens like fingerprints or handwriting.',
      },
    ],
    keywords: ['double jeopardy', 'self incrimination', 'ex post facto', 'accused', 'interrogation'],
  },
  {
    id: 'const-art-21',
    articleNumber: 'Article 21',
    part: 'Part III — Fundamental Rights',
    title: 'Protection of Life and Personal Liberty',
    articleText:
      'No person shall be deprived of his life or personal liberty except according to procedure established by law.',
    plainEnglish:
      'The most expansive human rights provision in Indian law. Courts require that any law restricting life or liberty must be fair, just, and reasonable—covering dignity, privacy, livelihood, clean environment, healthcare, bail liberty, and speedy trial.',
    fundamentalRightsImpact:
      'Available to citizens and non-citizens alike and cannot be suspended during an Emergency. Anchors PILs, privacy jurisprudence (foundation of DPDP Act 2023), and criminal bail safeguards.',
    landmarkCases: [
      {
        caseName: 'Maneka Gandhi v. Union of India',
        year: '1978',
        principle: 'Interlinked Articles 14, 19, and 21 ("Golden Triangle"); procedure must be fair, just, and reasonable.',
      },
      {
        caseName: 'K.S. Puttaswamy v. Union of India',
        year: '2017',
        principle: 'Unanimous 9-judge bench affirmed Right to Privacy as an intrinsic Fundamental Right under Article 21.',
      },
      {
        caseName: 'Olga Tellis v. Bombay Municipal Corporation',
        year: '1985',
        principle: 'Held that the right to livelihood is an integral facet of the right to life.',
      },
    ],
    keywords: ['privacy', 'liberty', 'life', 'dignity', 'bail', 'speedy trial', 'golden triangle', 'livelihood'],
  },
  {
    id: 'const-art-22',
    articleNumber: 'Article 22',
    part: 'Part III — Fundamental Rights',
    title: 'Protection Against Arrest and Detention',
    articleText:
      'No person who is arrested shall be detained in custody without being informed, as soon as may be, of the grounds for such arrest, nor denied the right to consult and be defended by a legal practitioner of his choice. Every person arrested shall be produced before the nearest Magistrate within twenty-four hours.',
    plainEnglish:
      'Guarantees arrested persons the right to know why they were arrested, access a lawyer immediately, and be brought before a Magistrate within 24 hours (excluding travel time). Separate procedural limits govern preventive detention.',
    fundamentalRightsImpact:
      'Directly governs arrest legality and mandatory grounds-of-arrest disclosure during criminal investigations (including PMLA, UAPA, and BNSS arrests).',
    landmarkCases: [
      {
        caseName: 'D.K. Basu v. State of West Bengal',
        year: '1997',
        principle: 'Laid down binding arrest and detention guidelines including arrest memos and medical checks.',
      },
      {
        caseName: 'Pankaj Bansal v. Union of India',
        year: '2023',
        principle: 'Written grounds of arrest must be furnished to the accused as a constitutional mandate.',
      },
    ],
    keywords: ['arrest', 'detention', '24 hours', 'magistrate', 'lawyer', 'grounds of arrest'],
  },
  {
    id: 'const-art-32',
    articleNumber: 'Article 32',
    part: 'Part III — Fundamental Rights',
    title: 'Right to Constitutional Remedies (Supreme Court Writs)',
    articleText:
      'The right to move the Supreme Court by appropriate proceedings for the enforcement of the rights conferred by Part III is guaranteed. The Supreme Court shall have power to issue directions or orders or writs, including habeas corpus, mandamus, prohibition, quo warranto and certiorari.',
    plainEnglish:
      'Makes the right to enforce Fundamental Rights itself a Fundamental Right. Grants direct access to the Supreme Court via five prerogative writs without exhausting lower courts where clear Part III infringement exists.',
    fundamentalRightsImpact:
      'Called the "heart and soul of the Constitution" by Dr. B.R. Ambedkar. Forms part of the unamendable Basic Structure doctrine.',
    landmarkCases: [
      {
        caseName: 'Romesh Thappar v. State of Madras',
        year: '1950',
        principle: 'A citizen can approach the Supreme Court directly under Article 32 without first moving the High Court.',
      },
      {
        caseName: 'L. Chandra Kumar v. Union of India',
        year: '1997',
        principle: 'Judicial review under Articles 32 and 226 is an inviolable part of the Basic Structure.',
      },
    ],
    keywords: ['writ jurisdiction', 'habeas corpus', 'mandamus', 'certiorari', 'prohibition', 'quo warranto', 'pil'],
  },
  {
    id: 'const-art-39a',
    articleNumber: 'Article 39A',
    part: 'Part IV — DPSP & Duties',
    title: 'Equal Justice and Free Legal Aid',
    articleText:
      'The State shall secure that the operation of the legal system promotes justice, on a basis of equal opportunity, and shall, in particular, provide free legal aid, by suitable legislation or schemes or in any other way, to ensure that opportunities for securing justice are not denied to any citizen by reason of economic or other disabilities.',
    plainEnglish:
      'Mandates free legal representation and accessible justice mechanisms for economically weaker litigants, leading to the Legal Services Authorities Act, 1987 and Lok Adalats.',
    fundamentalRightsImpact:
      'Read alongside Article 21, courts treat free legal aid for indigent accused persons as an enforceable component of fair trial.',
    landmarkCases: [
      {
        caseName: 'Hussainara Khatoon v. State of Bihar',
        year: '1979',
        principle: 'Recognized free legal services as an essential element of reasonable, fair, and just procedure under Article 21.',
      },
    ],
    keywords: ['legal aid', 'lok adalat', 'free lawyer', 'equal justice', 'dpsp'],
  },
  {
    id: 'const-art-51a',
    articleNumber: 'Article 51A',
    part: 'Part IV — DPSP & Duties',
    title: 'Fundamental Duties of Citizens',
    articleText:
      'It shall be the duty of every citizen of India to abide by the Constitution, uphold sovereignty and integrity, promote harmony, protect the natural environment, develop scientific temper, safeguard public property, and provide educational opportunities to children aged 6–14.',
    plainEnglish:
      'Lists eleven civic duties added via the 42nd (and 86th) Amendments. Though not directly enforceable via writs on their own, courts rely on them to interpret statutory obligations and environmental protections.',
    fundamentalRightsImpact:
      'Balances Part III rights with civic responsibility; frequently cited to test reasonableness of restrictions under Article 19.',
    landmarkCases: [
      {
        caseName: 'M.C. Mehta v. Union of India',
        year: '1987',
        principle: 'Relied on Article 51A(g) to emphasize environmental protection obligations across India.',
      },
    ],
    keywords: ['fundamental duties', 'environment', 'citizens', '42nd amendment'],
  },
  {
    id: 'const-art-136',
    articleNumber: 'Article 136',
    part: 'Part V — Union Judiciary',
    title: 'Special Leave to Appeal by the Supreme Court (SLP)',
    articleText:
      'Notwithstanding anything in this Chapter, the Supreme Court may, in its discretion, grant special leave to appeal from any judgment, decree, determination, sentence or order in any cause or matter passed or made by any court or tribunal in the territory of India.',
    plainEnglish:
      'Gives the Supreme Court sweeping discretionary power to hear urgent or substantial appeals from any Indian court or tribunal (excluding Armed Forces tribunals) where grave injustice or a substantial question of law arises.',
    fundamentalRightsImpact:
      'Vital appellate safeguard correcting miscarriage of justice where statutory appeals are barred or exhausted.',
    landmarkCases: [
      {
        caseName: 'Kunhayammed v. State of Kerala',
        year: '2000',
        principle: 'Clarified the Doctrine of Merger when SLPs are dismissed at admission versus after granting leave.',
      },
    ],
    keywords: ['slp', 'special leave petition', 'supreme court appeal', 'tribunal'],
  },
  {
    id: 'const-art-142',
    articleNumber: 'Article 142',
    part: 'Part V — Union Judiciary',
    title: 'Enforcement of Decrees & Complete Justice',
    articleText:
      'The Supreme Court in the exercise of its jurisdiction may pass such decree or make such order as is necessary for doing complete justice in any cause or matter pending before it.',
    plainEnglish:
      'Allows the Supreme Court to craft extraordinary equitable remedies—such as granting mutual consent divorce directly in irretrievable breakdown cases or structuring environmental/governance directions—where existing statutes fall short.',
    fundamentalRightsImpact:
      'Supplements statutory gaps to achieve substantive justice, though it cannot override express substantive fundamental rights.',
    landmarkCases: [
      {
        caseName: 'Shilpa Sailesh v. Varun Sreenivasan',
        year: '2023',
        principle: 'Affirmed Supreme Court power under Article 142 to dissolve marriage on irretrievable breakdown.',
      },
    ],
    keywords: ['complete justice', 'divorce', 'extraordinary remedy', 'supreme court'],
  },
  {
    id: 'const-art-226',
    articleNumber: 'Article 226',
    part: 'Part VI — High Courts',
    title: 'Power of High Courts to Issue Certain Writs',
    articleText:
      'Notwithstanding anything in Article 32, every High Court shall have power, throughout the territories in relation to which it exercises jurisdiction, to issue to any person or authority, including any Government, directions, orders or writs for the enforcement of any of the rights conferred by Part III and for any other purpose.',
    plainEnglish:
      'Grants High Courts even broader writ jurisdiction than the Supreme Court: citizens can challenge both Fundamental Rights breaches and ordinary statutory/contractual arbitrariness by public authorities.',
    fundamentalRightsImpact:
      'Primary frontline constitutional remedy across Indian states. High Courts can grant interim relief and examine jurisdictional errors, natural justice breaches, and statutory ultra vires.',
    landmarkCases: [
      {
        caseName: 'Whirlpool Corporation v. Registrar of Trade Marks',
        year: '1998',
        principle: 'Alternative remedy does not bar Article 226 writs where natural justice is violated or jurisdiction is lacking.',
      },
      {
        caseName: 'Radha Krishan Industries v. State of Himachal Pradesh',
        year: '2021',
        principle: 'Consolidated principles governing maintainability of High Court writ petitions alongside statutory remedies.',
      },
    ],
    keywords: ['writ jurisdiction', 'high court', 'mandamus', 'certiorari', 'alternative remedy', 'any other purpose'],
  },
  {
    id: 'const-art-300a',
    articleNumber: 'Article 300A',
    part: 'Part XII & XX — Property & Amendments',
    title: 'Right to Property (Constitutional Legal Right)',
    articleText:
      'No person shall be deprived of his property save by authority of law.',
    plainEnglish:
      'After the 44th Amendment (1978) removed property from Part III Fundamental Rights, Article 300A protects property as a constitutional legal right. The government cannot take private land or assets without a valid statute and fair procedure.',
    fundamentalRightsImpact:
      'Not a Fundamental Right (so challenged via Art. 226 rather than Art. 32), yet recognized by the Supreme Court as a closely linked human right requiring valid law, public purpose, and fair compensation.',
    landmarkCases: [
      {
        caseName: 'Kolkata Municipal Corporation v. Bimal Kumar Shah',
        year: '2024',
        principle: 'Enumerated seven mandatory sub-rights (notice, hearing, reasoned decision, compensation, etc.) for lawful land acquisition under Art. 300A.',
      },
    ],
    keywords: ['property', 'land acquisition', 'compensation', '44th amendment'],
  },
  {
    id: 'const-art-368',
    articleNumber: 'Article 368',
    part: 'Part XII & XX — Property & Amendments',
    title: 'Power of Parliament to Amend the Constitution',
    articleText:
      'Notwithstanding anything in this Constitution, Parliament may in exercise of its constituent power amend by way of addition, variation or repeal any provision of this Constitution in accordance with the procedure laid down in this article.',
    plainEnglish:
      'Sets the procedure for constitutional amendments—special majority of both Houses, plus ratification by at least half of the States for federal provisions—subject to the Basic Structure limitation.',
    fundamentalRightsImpact:
      'Parliament cannot invoke Article 368 to abrogate the Basic Structure (supremacy of Constitution, rule of law, federalism, secularism, judicial review, or core Fundamental Rights).',
    landmarkCases: [
      {
        caseName: 'Kesavananda Bharati v. State of Kerala',
        year: '1973',
        principle: 'Established the Basic Structure Doctrine limiting Parliament’s amending power under Article 368.',
      },
      {
        caseName: 'Minerva Mills Ltd. v. Union of India',
        year: '1980',
        principle: 'Harmony between Fundamental Rights and DPSPs is itself a Basic Structure feature.',
      },
    ],
    keywords: ['amendment', 'basic structure', 'special majority', 'parliament', 'federalism'],
  },
];

export const LAW_CROSS_REFERENCE: LawCrossReference[] = [
  // IPC <-> BNS
  {
    id: 'ipc-302-bns-103',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Murder & Mob Lynching',
    oldSection: 'Section 302, IPC',
    newSection: 'Section 103, BNS',
    keyChanges:
      'Retains core murder punishment while introducing explicit sub-section 103(2) for mob lynching committed by a group of 5 or more persons on grounds of race, caste, community, sex, place of birth, language, or personal belief.',
    punishmentOrProcedure: 'Death or imprisonment for life, and fine. Cognizable, non-bailable, Court of Session.',
    keywords: ['murder', '302', '103', 'mob lynching', 'homicide'],
  },
  {
    id: 'ipc-304a-bns-106',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Death by Negligence / Hit-and-Run',
    oldSection: 'Section 304A, IPC',
    newSection: 'Section 106, BNS',
    keyChanges:
      'Raises maximum term from 2 years to 5 years for general rash/negligent death; separates medical negligence (capped at 2 years) and adds aggravated S. 106(2) for escaping without reporting to police/magistrate (subject to notification status).',
    punishmentOrProcedure: 'Up to 5 years + fine (up to 2 yrs for registered medical practitioner; up to 10 yrs under S. 106(2) when notified).',
    keywords: ['negligence', 'accident', '304a', '106', 'hit and run', 'medical negligence'],
  },
  {
    id: 'ipc-307-bns-109',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Attempt to Murder',
    oldSection: 'Section 307, IPC',
    newSection: 'Section 109, BNS',
    keyChanges: 'Substantive elements retained cleanly with minor modernization of text and reorganization.',
    punishmentOrProcedure: 'Up to 10 years + fine; up to life if hurt is caused. Cognizable, non-bailable.',
    keywords: ['attempt to murder', '307', '109'],
  },
  {
    id: 'ipc-375-bns-63',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Rape & Aggravated Sexual Offences',
    oldSection: 'Sections 375–376, IPC',
    newSection: 'Sections 63–64, BNS',
    keyChanges:
      'Exception 2 age raised from 15 to 18 years aligning with Supreme Court rulings and POCSO Act. Adds Section 69 separately for sexual intercourse by deceitful means / false promise of marriage.',
    punishmentOrProcedure: 'Minimum 10 years rigorous imprisonment up to life + fine. Cognizable, non-bailable.',
    keywords: ['rape', '375', '376', '63', '64', '69', 'sexual assault'],
  },
  {
    id: 'ipc-378-bns-303',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Theft & Snatching',
    oldSection: 'Sections 378–379, IPC',
    newSection: 'Section 303 & 304, BNS',
    keyChanges:
      'Introduces community service for first-time petty theft below INR 5,000 if property is restored. Creates a distinct new offence of "Snatching" under Section 304 BNS.',
    punishmentOrProcedure: 'Up to 3 years or fine/community service (petty first offence); up to 3 years + fine for snatching.',
    keywords: ['theft', '378', '379', '303', '304', 'snatching', 'community service'],
  },
  {
    id: 'ipc-406-bns-316',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Criminal Breach of Trust',
    oldSection: 'Sections 405–406, IPC',
    newSection: 'Section 316, BNS',
    keyChanges:
      'Consolidates all graded forms (carrier, clerk, public servant, banker) into one structured provision; raises imprisonment for basic breach of trust from 3 to 5 years.',
    punishmentOrProcedure: 'Up to 5 years or fine or both (basic offence under S. 316(2)).',
    keywords: ['breach of trust', '405', '406', '409', '316', 'embezzlement'],
  },
  {
    id: 'ipc-420-bns-318',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Cheating & Dishonest Inducement',
    oldSection: 'Sections 415 & 420, IPC',
    newSection: 'Section 318 (318(4)), BNS',
    keyChanges:
      'Merges definition (old IPC 415) and graded punishments including cheating & delivery of property (old IPC 420 → S. 318(4) BNS). Increases simple cheating max term from 1 to 3 years.',
    punishmentOrProcedure: 'Basic cheating: up to 3 yrs. Aggravated (delivery of property / 318(4)): up to 7 yrs + fine.',
    keywords: ['cheating', 'fraud', '415', '420', '318', 'dishonest inducement'],
  },
  {
    id: 'ipc-498a-bns-85',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Cruelty by Husband or Relatives',
    oldSection: 'Section 498A, IPC',
    newSection: 'Sections 85 & 86, BNS',
    keyChanges:
      'Splits the penal rule (Section 85) and the definition of "cruelty" (Section 86) into separate sections without diluting mental/physical cruelty or dowry harassment scope.',
    punishmentOrProcedure: 'Up to 3 years + fine. Cognizable (subject to safeguards), non-bailable.',
    keywords: ['498a', '85', '86', 'cruelty', 'dowry', 'domestic'],
  },
  {
    id: 'ipc-499-bns-356',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Defamation',
    oldSection: 'Sections 499–500, IPC',
    newSection: 'Section 356, BNS',
    keyChanges:
      'Consolidates definition, exceptions, and punishment; adds "community service" as an express alternative sentencing option for defamation convictions.',
    punishmentOrProcedure: 'Simple imprisonment up to 2 years, or fine, or both, or community service. Non-cognizable, bailable.',
    keywords: ['defamation', '499', '500', '356', 'libel', 'slander', 'community service'],
  },
  {
    id: 'ipc-124a-bns-152',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Sedition Replaced — Sovereignty & Unity',
    oldSection: 'Section 124A, IPC',
    newSection: 'Section 152, BNS',
    keyChanges:
      'Drops the colonial term "sedition" and "disaffection toward government". Penalizes acts exciting secession, armed rebellion, subversive activities, or endangering India’s sovereignty, unity, and integrity, explicitly permitting lawful criticism.',
    punishmentOrProcedure: 'Imprisonment for life or up to 7 years + fine. Cognizable, non-bailable.',
    keywords: ['sedition', '124a', '152', 'sovereignty', 'secession'],
  },
  {
    id: 'ipc-34-bns-3',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Common Intention',
    oldSection: 'Section 34, IPC',
    newSection: 'Section 3(5), BNS',
    keyChanges: 'Relocated inside general explanations; establishes joint criminal liability when multiple persons act in furtherance of common intention.',
    punishmentOrProcedure: 'Rule of constructive liability read with substantive offence.',
    keywords: ['common intention', '34', '3(5)', 'joint liability'],
  },
  {
    id: 'ipc-120b-bns-61',
    pair: 'IPC ↔ BNS',
    offenceOrTopic: 'Criminal Conspiracy',
    oldSection: 'Sections 120A–120B, IPC',
    newSection: 'Section 61, BNS',
    keyChanges: 'Consolidates definition and punishment cleanly under one section; core agreement + overt act principles unchanged.',
    punishmentOrProcedure: 'Matches abetment punishment for serious offences (2+ yrs); up to 6 months for other conspiracies.',
    keywords: ['conspiracy', '120a', '120b', '61'],
  },
  // CrPC <-> BNSS
  {
    id: 'crpc-41a-bnss-35',
    pair: 'CrPC ↔ BNSS',
    offenceOrTopic: 'Notice of Appearance Before Arrest',
    oldSection: 'Section 41A, CrPC',
    newSection: 'Section 35(3), BNSS',
    keyChanges:
      'Integrates arrest rules and notice-of-appearance rule into Section 35; adds prior DSP permission requirement before arresting infirm/elderly (60+) persons in offences punishable under 3 years.',
    punishmentOrProcedure: 'Mandatory notice for offences punishable up to 7 years where arrest is not necessary.',
    keywords: ['41a', '35', 'notice', 'arrest', 'arnesh kumar'],
  },
  {
    id: 'crpc-154-bnss-173',
    pair: 'CrPC ↔ BNSS',
    offenceOrTopic: 'FIR, Zero FIR & e-FIR',
    oldSection: 'Section 154, CrPC',
    newSection: 'Section 173, BNSS',
    keyChanges:
      'Expressly codifies Zero FIR (registration regardless of territorial jurisdiction) and electronic FIR (must be signed within 3 days). Introduces preliminary inquiry option (14 days) for offences punishable 3–7 years with DSP permission.',
    punishmentOrProcedure: 'Mandatory copy to informant/victim free of cost. Electronic forwarding allowed.',
    keywords: ['fir', 'zero fir', 'e-fir', '154', '173', 'preliminary inquiry'],
  },
  {
    id: 'crpc-167-bnss-187',
    pair: 'CrPC ↔ BNSS',
    offenceOrTopic: 'Police Custody Remand & Default Bail',
    oldSection: 'Section 167, CrPC',
    newSection: 'Section 187, BNSS',
    keyChanges:
      'Permits total 15 days of police custody to be taken in staggered parts within the initial 40 days (for 60-day offences) or 60 days (for 90-day offences) instead of strictly only the first 15 days.',
    punishmentOrProcedure: 'Default bail right after 60/90 days if investigation remains incomplete.',
    keywords: ['remand', 'default bail', 'custody', '167', '187'],
  },
  {
    id: 'crpc-438-bnss-482',
    pair: 'CrPC ↔ BNSS',
    offenceOrTopic: 'Anticipatory Bail',
    oldSection: 'Section 438, CrPC',
    newSection: 'Section 482, BNSS',
    keyChanges:
      'Streamlines wording removing redundant state-level variance clauses; affirms Court of Session & High Court authority to grant pre-arrest protection with tailored conditions.',
    punishmentOrProcedure: 'Pre-arrest bail for non-bailable offences; notice to Public Prosecutor where appropriate.',
    keywords: ['anticipatory bail', 'pre-arrest', '438', '482'],
  },
  {
    id: 'crpc-482-bnss-528',
    pair: 'CrPC ↔ BNSS',
    offenceOrTopic: 'Inherent Powers of High Court (Quashing)',
    oldSection: 'Section 482, CrPC',
    newSection: 'Section 528, BNSS',
    keyChanges: 'Retains identical broad inherent jurisdiction of High Courts to prevent abuse of court process or secure ends of justice (including FIR quashing).',
    punishmentOrProcedure: 'Original petition before the High Court.',
    keywords: ['inherent powers', 'quash fir', '482 crpc', '528 bnss'],
  },
  {
    id: 'crpc-144-bnss-163',
    pair: 'CrPC ↔ BNSS',
    offenceOrTopic: 'Urgent Orders / Prohibitory Orders',
    oldSection: 'Section 144, CrPC',
    newSection: 'Section 163, BNSS',
    keyChanges: 'Re-numbered with streamlined drafting; retains 2-month ceiling (extendable up to 6 months by State Government).',
    punishmentOrProcedure: 'Preventive order by District Magistrate, SDM, or empowered Executive Magistrate.',
    keywords: ['144', '163', 'curfew', 'prohibitory', 'nuisance'],
  },
  // IEA <-> BSA
  {
    id: 'iea-65b-bsa-63',
    pair: 'IEA ↔ BSA',
    offenceOrTopic: 'Admissibility of Electronic / Digital Records',
    oldSection: 'Section 65B, IEA',
    newSection: 'Section 63, BSA',
    keyChanges:
      'Significantly expands scope to semiconductor memory, smartphones, cloud servers, emails, and digital communications. Introduces a standardized statutory certificate format in the Schedule requiring BOTH party-in-charge AND expert hash value verification.',
    punishmentOrProcedure: 'Mandatory statutory Schedule certificate for secondary electronic evidence.',
    keywords: ['electronic evidence', '65b', '63', 'digital', 'hash', 'certificate', 'whatsapp'],
  },
  {
    id: 'iea-45-bsa-39',
    pair: 'IEA ↔ BSA',
    offenceOrTopic: 'Expert Opinion (incl. Digital Forensics)',
    oldSection: 'Section 45, IEA',
    newSection: 'Section 39, BSA',
    keyChanges:
      'Explicitly widens admissible expert fields beyond handwriting/fingerprints to include Examiner of Electronic Evidence under Section 79A of the IT Act and modern scientific disciplines.',
    punishmentOrProcedure: 'Corroborative expert evidence tested via cross-examination.',
    keywords: ['expert opinion', '45', '39', 'forensic', 'digital examiner'],
  },
  {
    id: 'iea-24-bsa-22',
    pair: 'IEA ↔ BSA',
    offenceOrTopic: 'Confessions Caused by Inducement, Threat, or Coercion',
    oldSection: 'Sections 24–27, IEA',
    newSection: 'Sections 22–23, BSA',
    keyChanges:
      'Explicitly inserts "coercion" alongside inducement, threat, or promise making coerced confessions irrelevant. Consolidates police confession bars and discovery-of-fact exception cleanly into Section 23.',
    punishmentOrProcedure: 'Confessions to police remain inadmissible except discovery facts distinctly related.',
    keywords: ['confession', 'coercion', '24', '25', '26', '27', '22', '23'],
  },
  {
    id: 'iea-101-bsa-104',
    pair: 'IEA ↔ BSA',
    offenceOrTopic: 'Burden of Proof',
    oldSection: 'Sections 101–102, IEA',
    newSection: 'Sections 104–105, BSA',
    keyChanges: 'Retains foundational evidentiary burden rules with modernized phrasing and illustrations.',
    punishmentOrProcedure: 'Party asserting affirmative fact carries the legal burden of proof.',
    keywords: ['burden of proof', '101', '102', '104', '105'],
  },
];
