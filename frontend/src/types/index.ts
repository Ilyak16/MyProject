/* ================================================================
   Общие TypeScript типы фронтенда
   Соответствуют типам backend/src/types/index.ts
   ================================================================ */

// Роли пользователей
export type UserRole = 'guest' | 'teacher' | 'student';

// Статусы участников курса
export type MemberStatus = 'invited' | 'joined';

// Статусы сдачи заданий
export type SubmissionStatus = 'submitted' | 'graded';

// ======= Пользователь =======

export interface IUserSafe {
  id: number;
  email: string;
  name: string;
  current_role: UserRole;
  created_at: string;
}

export interface IAuthResponse {
  token: string;
  user: IUserSafe;
  needsRoleSelection: boolean;
}

// ======= Курсы =======

export interface ICourse {
  id: number;
  title: string;
  subject: string;
  description: string | null;
  join_code: string;
  teacher_id: number;
  created_at: string;
}

export interface ICourseWithDetails extends ICourse {
  teacher_name?: string;
  teacher_email?: string;
  students_count?: number;
  member_status?: MemberStatus;
  gradient_class?: string;
}

export interface ICreateCourseDto {
  title: string;
  subject: string;
  description?: string;
}

// ======= Приглашения и Участники курса (Задача 9.2) =======

export interface IInvitation {
  invitation_id: number;
  course_id: number;
  status: MemberStatus;
  invited_at: string;
  course_title: string;
  course_subject: string;
  course_description: string | null;
  join_code: string;
  teacher_name: string;
  teacher_email: string;
}

export interface ICourseMemberWithDetails {
  id: number;
  course_id: number;
  student_id: number;
  status: MemberStatus;
  joined_at: string;
  name: string;
  email: string;
  current_role: UserRole;
}

export interface IInviteStudentDto {
  email: string;
}

export interface IInviteResult {
  courseId: number;
  courseTitle: string;
  studentId: number;
  studentEmail: string;
  studentName: string;
  status: MemberStatus;
  isNewUser: boolean;
}

// ======= Материалы и Лента курса (Задача 9.1) =======

export interface IMaterialAttachment {
  id: number;
  material_id: number;
  file_name: string;
  file_url: string;
  file_type?: string;
  created_at: string;
}

export interface ICreateMaterialAttachmentDto {
  file_name: string;
  file_url: string;
  file_type?: string;
}

export interface ICreateMaterialDto {
  content: string;
  attachments?: ICreateMaterialAttachmentDto[];
}

export interface IMaterial {
  id: number;
  course_id: number;
  author_id: number;
  content: string;
  created_at: string;
}

export interface IMaterialWithDetails extends IMaterial {
  author_name?: string;
  author_email?: string;
  attachments: IMaterialAttachment[];
}

export interface IUpcomingAssignment {
  id: number;
  course_id: number;
  title: string;
  deadline: string | null;
  max_score: number;
}

// ======= Задания курса (Блок 10) =======

export interface IAssignmentAttachment {
  id: number;
  assignment_id: number;
  file_name: string;
  file_url: string;
  created_at: string;
}

export interface ICreateAssignmentAttachmentDto {
  file_name: string;
  file_url: string;
}

export interface ICreateAssignmentDto {
  title: string;
  description?: string;
  max_score?: number;
  deadline?: string | null;
  attachments?: ICreateAssignmentAttachmentDto[];
}

export interface IMySubmissionBrief {
  id: number;
  status: 'submitted' | 'graded';
  score: number | null;
  teacher_comment: string | null;
  submitted_at: string;
}

export interface IAssignmentWithDetails {
  id: number;
  course_id: number;
  title: string;
  description: string | null;
  max_score: number;
  deadline: string | null;
  created_at: string;
  submissions_count?: number;
  attachments: IAssignmentAttachment[];
  my_submission?: IMySubmissionBrief | null;
}

// ======= Сдача работ учащимися (Задача 10.2) =======

export interface ISubmissionFile {
  id: number;
  submission_id: number;
  file_name: string;
  file_url: string;
  created_at: string;
}

export interface ICreateSubmissionFileDto {
  file_name: string;
  file_url: string;
}

export interface ICreateSubmissionDto {
  text_answer?: string;
  attachments?: ICreateSubmissionFileDto[];
  replace_files?: boolean;
}

export interface ISubmissionDetails {
  id: number;
  assignment_id: number;
  student_id: number;
  student_name?: string;
  student_email?: string;
  text_answer: string | null;
  submitted_at: string;
  score: number | null;
  teacher_comment: string | null;
  status: 'submitted' | 'graded';
  files: ISubmissionFile[];
  is_late?: boolean;
  max_score?: number;
}

export interface IGradeSubmissionDto {
  score: number;
  teacher_comment?: string | null;
}

export interface IAssignmentSubmissionsResponse {
  assignment_id: number;
  assignment_title: string;
  max_score: number;
  deadline: string | null;
  total_submissions: number;
  graded_submissions: number;
  pending_submissions: number;
  submissions: ISubmissionDetails[];
}

// ======= Комментарии к заданиям (Задача 10.4) =======

export interface ICommentWithAuthor {
  id: number;
  assignment_id: number;
  user_id: number;
  text: string;
  attachment_url?: string | null;
  created_at: string;
  user_name: string;
  user_email: string;
  user_role: 'teacher' | 'student';
}

export interface ICreateCommentDto {
  text: string;
  attachment_url?: string;
}

// ======= Журнал успеваемости и оценки (Задача 11.1) =======

export interface IGradebookAssignmentColumn {
  id: number;
  title: string;
  max_score: number;
  deadline: string | null;
  created_at: string;
}

export interface IGradebookItem {
  assignment_id: number;
  assignment_title: string;
  submission_id: number | null;
  status: 'not_submitted' | 'submitted' | 'graded';
  score: number | null;
  max_score: number;
  submitted_at: string | null;
  is_late: boolean;
}

export interface IGradebookStudentRow {
  student_id: number;
  student_name: string;
  student_email: string;
  grades: IGradebookItem[];
  total_score: number;
  max_possible_score: number;
  percentage: number;
}

export interface IGradebookSummary {
  total_students: number;
  total_assignments: number;
  max_course_score: number;
  average_score: number;
  average_percentage: number;
}

export interface IGradebookResponse {
  course: {
    id: number;
    title: string;
    subject?: string;
    teacher_id: number;
  };
  assignments: IGradebookAssignmentColumn[];
  students: IGradebookStudentRow[];
  summary: IGradebookSummary;
}

// ======= Стандартный ответ API =======

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  statusCode?: number;
}

// ======= Навигация и UI =======

export interface ISidebarItem {
  id: string;
  label: string;
  icon: string;
  to?: string;
  children?: ISidebarItem[];
  badge?: number;
}

// ======= Тема =======
export type ThemeMode = 'light' | 'dark';
