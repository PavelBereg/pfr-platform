export type Role = "STUDENT" | "TEACHER" | "ADMIN";

export type User = {
  id: string;
  fullName: string;
  email: string;
  telegramHandle?: string | null;
  role: Role;
  groupId?: string | null;
  isArchived?: boolean;
  archivedAt?: string | null;
  createdAt?: string;
  group?: {
    id: string;
    name: string;
  } | null;
};

export type ReportStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "IN_REVIEW"
  | "NEEDS_REVISION"
  | "ACCEPTED"
  | "REJECTED";

export type Group = {
  id: string;
  name: string;
  createdAt?: string;
  _count?: {
    users: number;
  };
};

export type Subject = {
  id: string;
  name: string;
  description?: string | null;
  teacherId: string;
  createdAt?: string;
  updatedAt?: string;
  teacher: {
    id: string;
    fullName: string;
    email?: string;
  };
  _count?: {
    tasks: number;
  };
};

export type Task = {
  id: string;
  title: string;
  description: string;
  requirements?: string | null;
  deadline: string;
  attachments: string[];
  createdAt?: string;
  updatedAt?: string;
  subject: Subject;
  _count?: {
    reports: number;
  };
};

export type Comment = {
  id: string;
  text: string;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    role: Role;
  };
};

export type ReportVersion = {
  id: string;
  fileUrl: string;
  submittedAt: string;
  note?: string | null;
};

export type ReportInsight = {
  id: string;
  structureScore: number;
  plagiarismScore: number;
  wordCount: number;
  estimatedPages: number;
  summary: string;
  strengths: string[];
  risks: string[];
  recommendations: string[];
  detectedSections: string[];
  missingSections: string[];
  similarityMatches: string[];
  generatedAt: string;
  updatedAt: string;
};

export type Report = {
  id: string;
  title: string;
  fileUrl: string;
  status: ReportStatus;
  submittedAt: string;
  updatedAt: string;
  taskId: string;
  task: Task;
  studentId: string;
  student: User;
  comments: Comment[];
  versions: ReportVersion[];
  insight?: ReportInsight | null;
};

export type Notification = {
  id: string;
  title: string;
  message: string;
  type: "SYSTEM" | "COMMENT" | "REVIEW" | "DEADLINE";
  isRead: boolean;
  createdAt: string;
};

export type NotificationChannel = "IN_APP" | "EMAIL" | "TELEGRAM";
export type NotificationDeliveryStatus = "MOCK_SENT" | "FAILED" | "SKIPPED";

export type NotificationChannelSummary = {
  channel: NotificationChannel;
  recipient: string;
  configured: boolean;
  provider: string;
  lastStatus: NotificationDeliveryStatus;
  lastDeliveryAt: string | null;
  deliveriesCount: number;
};

export type NotificationDelivery = {
  id: string;
  notificationId: string;
  userId: string;
  channel: NotificationChannel;
  recipient: string;
  provider: string;
  status: NotificationDeliveryStatus;
  errorMessage?: string | null;
  createdAt: string;
};

export type NotificationChannelOverview = {
  channels: NotificationChannelSummary[];
  recentDeliveries: NotificationDelivery[];
};

export type Paginated<T> = {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type AnalyticsOverview = {
  role: Role;
  totals: {
    totalReports: number;
    accepted: number;
    inReview: number;
    needsRevision: number;
  };
  acceptedRate: number;
  deadlineHealth: {
    upcoming: number;
    dueSoon: number;
    overdue: number;
  };
  reviewPipeline: {
    submitted: number;
    inReview: number;
    needsRevision: number;
    accepted: number;
    rejected: number;
  };
  roleSummary: {
    headline: string;
    subheadline: string;
    cards: Array<{
      label: string;
      value: number;
      description: string;
      accent: string;
    }>;
  };
  topEntities: Array<{
    label: string;
    value: number;
    description: string;
  }>;
  byStatus: Array<{
    status: ReportStatus;
    count: number;
  }>;
  bySubject: Array<{
    name: string;
    count: number;
  }>;
  byMonth: Array<{
    label: string;
    value: number;
  }>;
  deadlines: Task[];
};

export type GostGeneratorSection = {
  id: string;
  title: string;
  content: string;
  required: boolean;
};

export type GostGeneratorMetadata = {
  reportTitle: string;
  workType: string;
  subjectName: string;
  studentFullName: string;
  groupName: string;
  teacherFullName: string;
  organization: string;
  department: string;
  city: string;
  year: string;
  additionalInstructions: string;
};

export type GostGeneratorDraft = {
  draftId: string;
  metadata: GostGeneratorMetadata;
  sections: GostGeneratorSection[];
  references: string[];
  analysis: {
    wordCount: number;
    estimatedPages: number;
    detectedSections: string[];
    missingSections: string[];
    sourceFormat: string;
    recommendations: string[];
    extractionWarnings: string[];
    templateMode: "default" | "custom-docx" | "reference-only";
    templateApplied: boolean;
    templateFileName: string | null;
  };
};

export type GostGenerationResult = {
  fileUrl: string;
  fileName: string;
  profile: {
    font_name: string;
    font_size: number;
    line_spacing: number;
    margins: {
      top: number;
      bottom: number;
      left: number;
      right: number;
    };
  } | null;
  summary: {
    wordCount: number;
    estimatedPages: number;
    sectionsCount: number;
    referencesCount: number;
  };
  notes: string[];
};
