import { RowDataPacket } from 'mysql2';

// Роли пользователей
export type UserRole = 'guest' | 'teacher' | 'student';

// Статусы участников курса
export type MemberStatus = 'invited' | 'joined';

// Статусы сдачи заданий
export type SubmissionStatus = 'submitted' | 'graded';

// Сущность пользователя
export interface IUser extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  current_role: UserRole;
  created_at: Date;
}

// Публичный объект пользователя (без хеша пароля)
export type IUserSafe = Omit<IUser, 'password_hash'>;

// Полезная нагрузка JWT-токена
export interface IAuthTokenPayload {
  userId: number;
  email: string;
  role: UserRole;
}

// Ответ при успешной аутентификации / смене роли
export interface IAuthResponse {
  token: string;
  user: IUserSafe;
  needsRoleSelection: boolean;
}

// Расширение типа Request в Express для хранения авторизованного пользователя
declare global {
  namespace Express {
    interface Request {
      user?: IUserSafe;
    }
  }
}

// Сущность курса
export interface ICourse extends RowDataPacket {
  id: number;
  title: string;
  subject: string;
  description: string | null;
  join_code: string;
  teacher_id: number;
  created_at: Date;
}

// Расширенная информация о курсе (с именем преподавателя и количеством учащихся)
export interface ICourseWithDetails extends ICourse {
  teacher_name?: string;
  teacher_email?: string;
  students_count?: number;
  member_status?: MemberStatus;
}

// DTO создания курса
export interface ICreateCourseDto {
  title: string;
  subject: string;
  description?: string;
}

// DTO обновления курса
export interface IUpdateCourseDto {
  title?: string;
  subject?: string;
  description?: string;
  regenerateCode?: boolean;
}

// Сущность участника курса
export interface ICourseMember extends RowDataPacket {
  id: number;
  course_id: number;
  student_id: number;
  status: MemberStatus;
  joined_at: Date;
}

// Участник курса с подробными данными пользователя
export interface ICourseMemberWithDetails extends ICourseMember {
  name: string;
  email: string;
  current_role: UserRole;
}

// DTO для приглашения учащегося по Email
export interface IInviteStudentDto {
  email: string;
}

// Результат приглашения учащегося в курс
export interface IInviteResult {
  courseId: number;
  courseTitle: string;
  studentId: number;
  studentEmail: string;
  studentName: string;
  status: MemberStatus;
  isNewUser: boolean;
}

// DTO для вступления в курс по коду (Задача 3.3)
export interface IJoinByCodeDto {
  code?: string;
  join_code?: string;
}

// Приглашение учащегося с подробностями о курсе и преподавателе (Задача 3.3)
export interface IInvitationWithDetails extends RowDataPacket {
  invitation_id: number;
  course_id: number;
  status: MemberStatus;
  invited_at: Date;
  course_title: string;
  course_subject: string;
  course_description: string | null;
  join_code: string;
  teacher_name: string;
  teacher_email: string;
}

// Сущность учебного материала
export interface IMaterial extends RowDataPacket {
  id: number;
  course_id: number;
  author_id: number;
  content: string;
  created_at: Date;
}

// Вложения к материалам
export interface IMaterialAttachment extends RowDataPacket {
  id: number;
  material_id: number;
  file_name: string;
  file_url: string;
  file_type?: string;
  created_at: Date;
}

// Вложение для создания материала (DTO)
export interface ICreateMaterialAttachmentDto {
  file_name: string;
  file_url: string;
  file_type?: string;
}

// DTO для публикации учебного материала / объявления (Задача 4.1)
export interface ICreateMaterialDto {
  content: string;
  attachments?: ICreateMaterialAttachmentDto[];
}

// Учебный материал с автором и вложениями (Задача 4.1, 4.2)
export interface IMaterialWithDetails extends IMaterial {
  author_name?: string;
  author_email?: string;
  attachments: IMaterialAttachment[];
}

// Сущность задания
export interface IAssignment extends RowDataPacket {
  id: number;
  course_id: number;
  title: string;
  description: string | null;
  max_score: number;
  deadline: Date | null;
  created_at: Date;
}

// Вложения к заданиям
export interface IAssignmentAttachment extends RowDataPacket {
  id: number;
  assignment_id: number;
  file_name: string;
  file_url: string;
  created_at: Date;
}

// Вложение для создания задания (DTO)
export interface ICreateAssignmentAttachmentDto {
  file_name: string;
  file_url: string;
}

// DTO для создания учебного задания (Задача 5.1)
export interface ICreateAssignmentDto {
  title: string;
  description?: string;
  max_score?: number;
  deadline?: string | Date | null;
  attachments?: ICreateAssignmentAttachmentDto[];
}

// DTO для обновления задания
export interface IUpdateAssignmentDto {
  title?: string;
  description?: string;
  max_score?: number;
  deadline?: string | Date | null;
  attachments?: ICreateAssignmentAttachmentDto[];
}

// Задание с вложениями и информацией о сдачах (Задача 5.1)
export interface IAssignmentWithDetails extends IAssignment {
  attachments: IAssignmentAttachment[];
  submissions_count?: number;
  my_submission?: {
    id: number;
    status: SubmissionStatus;
    score: number | null;
    submitted_at: Date;
  } | null;
}

// Решение студента
export interface ISubmission extends RowDataPacket {
  id: number;
  assignment_id: number;
  student_id: number;
  text_answer: string | null;
  submitted_at: Date;
  score: number | null;
  teacher_comment: string | null;
  status: SubmissionStatus;
}

// Файлы к решению
export interface ISubmissionFile extends RowDataPacket {
  id: number;
  submission_id: number;
  file_name: string;
  file_url: string;
  created_at: Date;
}

// Вложение для сдачи решения учащимся (DTO)
export interface ICreateSubmissionFileDto {
  file_name: string;
  file_url: string;
}

// DTO для отправки решения задания учащимся (Задача 5.2)
export interface ICreateSubmissionDto {
  text_answer?: string;
  attachments?: ICreateSubmissionFileDto[];
  replace_files?: boolean;
}

// Решение учащегося с прикрепленными файлами и подробностями
export interface ISubmissionWithFiles {
  id: number;
  assignment_id: number;
  student_id: number;
  text_answer: string | null;
  submitted_at: Date;
  score: number | null;
  teacher_comment: string | null;
  status: SubmissionStatus;
  files: ISubmissionFile[];
  student_name?: string;
  student_email?: string;
  is_late: boolean;
  max_score?: number;
}

// DTO для оценивания работы преподавателем (Задача 5.3)
export interface IGradeSubmissionDto {
  score: number;
  teacher_comment?: string | null;
}

// Решение учащегося с детальной информацией о задании
export interface ISubmissionDetails extends ISubmissionWithFiles {
  assignment_title?: string;
  max_score?: number;
  deadline?: Date | null;
  course_id?: number;
}

// Сводные данные по решениям задания для преподавателя (Задача 5.3)
export interface IAssignmentSubmissionsResponse {
  assignment_id: number;
  assignment_title: string;
  max_score: number;
  deadline: Date | null;
  total_submissions: number;
  graded_submissions: number;
  pending_submissions: number;
  submissions: ISubmissionWithFiles[];
}

// Комментарии к заданию
export interface IComment extends RowDataPacket {
  id: number;
  assignment_id: number;
  user_id: number;
  text: string;
  attachment_url: string | null;
  created_at: Date;
}

// DTO для создания комментария к заданию (Задача 6.1)
export interface ICreateCommentDto {
  text: string;
  attachment_url?: string | null;
}

// Комментарий к заданию с подробными данными об авторе (Задача 6.1)
export interface ICommentWithAuthor {
  id: number;
  assignment_id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  user_role: UserRole;
  text: string;
  attachment_url: string | null;
  created_at: Date;
}

// Элемент оценки в матрице успеваемости (Задача 6.2)
export interface IGradebookItem {
  assignment_id: number;
  assignment_title: string;
  submission_id: number | null;
  status: 'not_submitted' | 'submitted' | 'graded';
  score: number | null;
  max_score: number;
  submitted_at: Date | null;
  is_late: boolean;
}

// Строка учащегося в матрице успеваемости (Задача 6.2)
export interface IGradebookStudentRow {
  student_id: number;
  student_name: string;
  student_email: string;
  grades: IGradebookItem[];
  total_score: number;
  max_possible_score: number;
  percentage: number;
}

// Колонка задания в журнале успеваемости (Задача 6.2)
export interface IGradebookAssignmentColumn {
  id: number;
  title: string;
  max_score: number;
  deadline: Date | null;
  created_at: Date;
}

// Сводная матрица успеваемости по курсу (Задача 6.2)
export interface IGradebookResponse {
  course: {
    id: number;
    title: string;
    subject: string;
    teacher_id: number;
  };
  assignments: IGradebookAssignmentColumn[];
  students: IGradebookStudentRow[];
  summary: {
    total_students: number;
    total_assignments: number;
    max_course_score: number;
    average_score: number;
    average_percentage: number;
  };
}

// Метаданные загруженного файла
export interface IUploadedFile {
  originalName: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  path: string;
}

// Стандартный ответ API
export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  statusCode?: number;
}

