export interface DraftTemplateField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date' | 'select';
  placeholder?: string;
  options?: string[];
  required?: boolean;
  defaultValue?: string;
  fullWidth?: boolean;
}

export interface DraftTemplateDefinition {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  defaultJurisdiction: string;
  fields: DraftTemplateField[];
}

export const LEGAL_DRAFT_TEMPLATES: DraftTemplateDefinition[] = [
  {
    id: 'nda',
    label: 'Non-Disclosure Agreement (NDA)',
    shortLabel: 'NDA',
    description:
      'Mutual or unilateral confidentiality agreement aligned with the Indian Contract Act, 1872 and DPDP Act, 2023.',
    defaultJurisdiction: 'Bengaluru, Karnataka',
    fields: [
      {
        key: 'ndaType',
        label: 'Agreement type',
        type: 'select',
        options: ['Mutual (Two-Way)', 'One-Way (Disclosing → Receiving)'],
        defaultValue: 'Mutual (Two-Way)',
      },
      {
        key: 'effectiveDate',
        label: 'Effective date',
        type: 'date',
      },
      {
        key: 'partyA',
        label: 'First / Disclosing party',
        type: 'text',
        placeholder: 'e.g. Horizon Labs Pvt. Ltd., CIN [●]',
        required: true,
        fullWidth: true,
      },
      {
        key: 'partyB',
        label: 'Second / Receiving party',
        type: 'text',
        placeholder: 'e.g. Aarav Tech Solutions LLP',
        required: true,
        fullWidth: true,
      },
      {
        key: 'termYears',
        label: 'Confidentiality duration',
        type: 'text',
        placeholder: 'e.g. 3 years post-termination',
        defaultValue: '3 years from termination',
      },
      {
        key: 'penaltyCap',
        label: 'Liability / damages note (INR)',
        type: 'text',
        placeholder: 'e.g. Actual proven damages capped at INR 10,00,000',
      },
      {
        key: 'purpose',
        label: 'Purpose & scope of disclosure',
        type: 'textarea',
        placeholder: 'Describe business evaluation, software code, client lists, pricing, or investor discussions…',
        required: true,
        fullWidth: true,
      },
    ],
  },
  {
    id: 'rent-leave-license',
    label: 'Residential Rent / Leave & License Agreement',
    shortLabel: 'Rent / Leave & License',
    description:
      '11-month residential tenancy format with license fee, refundable deposit, lock-in, notice, and maintenance terms.',
    defaultJurisdiction: 'Mumbai, Maharashtra',
    fields: [
      {
        key: 'agreementForm',
        label: 'Format',
        type: 'select',
        options: ['11-Month Leave & License', 'Residential Lease / Rent Agreement'],
        defaultValue: '11-Month Leave & License',
      },
      {
        key: 'startDate',
        label: 'Commencement date',
        type: 'date',
      },
      {
        key: 'landlord',
        label: 'Licensor / Landlord name',
        type: 'text',
        placeholder: 'Full legal name of property owner',
        required: true,
        fullWidth: true,
      },
      {
        key: 'tenant',
        label: 'Licensee / Tenant name',
        type: 'text',
        placeholder: 'Full legal name of occupant/tenant',
        required: true,
        fullWidth: true,
      },
      {
        key: 'propertyAddress',
        label: 'Premises address',
        type: 'textarea',
        placeholder: 'Flat no., building, locality, PIN code',
        required: true,
        fullWidth: true,
      },
      {
        key: 'monthlyRent',
        label: 'Monthly rent / fee (INR)',
        type: 'text',
        placeholder: 'e.g. INR 45,000 per month',
        required: true,
      },
      {
        key: 'securityDeposit',
        label: 'Security deposit (INR)',
        type: 'text',
        placeholder: 'e.g. INR 1,50,000 (refundable)',
        required: true,
      },
      {
        key: 'lockInPeriod',
        label: 'Lock-in period',
        type: 'text',
        placeholder: 'e.g. 6 months',
        defaultValue: '6 months',
      },
      {
        key: 'noticePeriod',
        label: 'Notice period',
        type: 'text',
        placeholder: 'e.g. 1 month written notice',
        defaultValue: '1 month written notice',
      },
    ],
  },
  {
    id: 'legal-notice',
    label: 'Legal Notice (S.138 NI Act / Breach / Recovery)',
    shortLabel: 'Legal Notice',
    description:
      'Formal statutory or commercial demand notice covering Cheque Bounce (Section 138 NI Act), Breach of Contract, or Recovery of Dues.',
    defaultJurisdiction: 'New Delhi, India',
    fields: [
      {
        key: 'noticeCategory',
        label: 'Notice category',
        type: 'select',
        options: [
          'Cheque Bounce under Section 138 NI Act',
          'Breach of Contract',
          'Recovery of Dues / Unpaid Invoices',
        ],
        defaultValue: 'Cheque Bounce under Section 138 NI Act',
        fullWidth: true,
      },
      {
        key: 'sender',
        label: 'Sender / Client name',
        type: 'text',
        placeholder: 'e.g. Sunrise Traders Pvt. Ltd.',
        required: true,
        fullWidth: true,
      },
      {
        key: 'recipient',
        label: 'Recipient / Addressee name',
        type: 'text',
        placeholder: 'e.g. Mr. Rajesh Kumar, Proprietor, RK Enterprises',
        required: true,
        fullWidth: true,
      },
      {
        key: 'claimAmount',
        label: 'Claim / Cheque amount (INR)',
        type: 'text',
        placeholder: 'e.g. INR 4,25,000',
        required: true,
      },
      {
        key: 'incidentDate',
        label: 'Key date (Return memo / Breach / Invoice)',
        type: 'date',
      },
      {
        key: 'complianceWindow',
        label: 'Compliance window',
        type: 'text',
        placeholder: 'e.g. 15 days from receipt',
        defaultValue: '15 days from receipt of this notice',
      },
      {
        key: 'referenceDetails',
        label: 'Invoice / Cheque / Contract ref. (optional)',
        type: 'text',
        placeholder: 'e.g. Cheque No. [●], Bank Return Memo dated [●]',
      },
      {
        key: 'facts',
        label: 'Key facts & relief demanded',
        type: 'textarea',
        placeholder: 'Outline transaction background, dishonour/default details, interest claimed, and legal action warned…',
        required: true,
        fullWidth: true,
      },
    ],
  },
  {
    id: 'rti-application',
    label: 'RTI Application (Section 6, RTI Act 2005)',
    shortLabel: 'RTI Application',
    description:
      'Structured Right to Information request addressed to the Central or State Public Information Officer (CPIO / SPIO).',
    defaultJurisdiction: 'New Delhi, India',
    fields: [
      {
        key: 'applicantName',
        label: 'Applicant full name',
        type: 'text',
        placeholder: 'Citizen applicant name',
        required: true,
        fullWidth: true,
      },
      {
        key: 'publicAuthority',
        label: 'Public authority & CPIO / SPIO',
        type: 'text',
        placeholder: 'e.g. Public Information Officer, Municipal Corporation / Ministry of [●]',
        required: true,
        fullWidth: true,
      },
      {
        key: 'applicationDate',
        label: 'Application date',
        type: 'date',
      },
      {
        key: 'feeMode',
        label: 'Application fee (INR 10)',
        type: 'text',
        placeholder: 'e.g. INR 10 via Indian Postal Order / RTI Online portal',
        defaultValue: 'INR 10 via Indian Postal Order / Online payment',
      },
      {
        key: 'periodCovered',
        label: 'Period of information sought',
        type: 'text',
        placeholder: 'e.g. 1 April 2024 to 31 March 2026',
        fullWidth: true,
      },
      {
        key: 'informationSought',
        label: 'Specific information / records requested',
        type: 'textarea',
        placeholder: 'List numbered questions (certified copies, sanction orders, tender awards, inspection requests, action taken reports)…',
        required: true,
        fullWidth: true,
      },
    ],
  },
  {
    id: 'freelance-employment',
    label: 'Freelance / Employment Service Agreement',
    shortLabel: 'Freelance / Employment',
    description:
      'Compliant Indian services or employment agreement covering compensation, deliverables, IP assignment, and Section 27 ICA-safe terms.',
    defaultJurisdiction: 'Hyderabad, Telangana',
    fields: [
      {
        key: 'engagementType',
        label: 'Engagement type',
        type: 'select',
        options: ['Freelance / Independent Contractor', 'Full-Time Employment'],
        defaultValue: 'Freelance / Independent Contractor',
        fullWidth: true,
      },
      {
        key: 'company',
        label: 'Company / Client name',
        type: 'text',
        placeholder: 'e.g. Meridian Software Pvt. Ltd.',
        required: true,
        fullWidth: true,
      },
      {
        key: 'serviceProvider',
        label: 'Freelancer / Employee name',
        type: 'text',
        placeholder: 'Full legal name or consulting entity',
        required: true,
        fullWidth: true,
      },
      {
        key: 'startDate',
        label: 'Start date',
        type: 'date',
      },
      {
        key: 'compensation',
        label: 'Compensation / Fee (INR)',
        type: 'text',
        placeholder: 'e.g. INR 1,20,000/month (+ GST) or CTC INR 18 LPA',
        required: true,
      },
      {
        key: 'termAndNotice',
        label: 'Term / Notice period',
        type: 'text',
        placeholder: 'e.g. 12 months · 30 days written notice',
        defaultValue: '30 days written notice',
      },
      {
        key: 'ipTerms',
        label: 'IP ownership & confidentiality',
        type: 'text',
        placeholder: 'e.g. Full work-for-hire IP assignment upon payment',
        defaultValue: 'IP assigns to Client/Company upon receipt of full payment',
      },
      {
        key: 'scopeOfWork',
        label: 'Role, deliverables & special terms',
        type: 'textarea',
        placeholder: 'Describe key responsibilities, milestones, TDS/GST billing, leave/probation, or reimbursement terms…',
        required: true,
        fullWidth: true,
      },
    ],
  },
];

export const AI_REWRITE_PRESETS = [
  'Make stricter',
  'Add arbitration clause in Mumbai',
  'Simplify language',
  'Add indemnity & liability cap',
  'Make mutual & balanced',
] as const;
