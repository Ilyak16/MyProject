import { Request, Response } from 'express';
import { pool } from '../config/db';
import { AppError } from '../middlewares/errorHandler';
import {
  IGradebookAssignmentColumn,
  IGradebookItem,
  IGradebookResponse,
  IGradebookStudentRow,
} from '../types';

/**
 * Экранирование значений ячеек для формата CSV
 */
function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '""';
  }
  const str = String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

/**
 * Контроллер сводного журнала успеваемости и экспорта в CSV (Блок 6, Задача 6.2)
 */
export class GradebookController {
  /**
   * Вспомогательный метод формирования матрицы успеваемости
   */
  public static async buildGradebookData(courseId: number, teacherId: number): Promise<IGradebookResponse> {
    // 1. Проверяем существование курса и права преподавателя
    const [courses] = await pool.query<any[]>(
      'SELECT id, title, subject, teacher_id FROM courses WHERE id = ? LIMIT 1',
      [courseId]
    );

    if (!courses || courses.length === 0) {
      throw new AppError('Курс не найден', 404);
    }

    const course = courses[0];
    if (course.teacher_id !== teacherId) {
      throw new AppError('Просматривать журнал успеваемости может только преподаватель этого курса', 403);
    }

    // 2. Получаем все задания курса в хронологическом порядке
    const [assignments] = await pool.query<any[]>(
      `SELECT id, title, max_score, deadline, created_at
       FROM assignments
       WHERE course_id = ?
       ORDER BY created_at ASC, id ASC`,
      [courseId]
    );

    const assignmentColumns: IGradebookAssignmentColumn[] = assignments.map(a => ({
      id: a.id,
      title: a.title,
      max_score: a.max_score,
      deadline: a.deadline ? new Date(a.deadline) : null,
      created_at: new Date(a.created_at),
    }));

    // 3. Получаем всех зачисленных учащихся курса (status = 'joined')
    const [students] = await pool.query<any[]>(
      `SELECT u.id, u.name, u.email
       FROM course_members cm
       JOIN users u ON cm.student_id = u.id
       WHERE cm.course_id = ? AND cm.status = 'joined'
       ORDER BY u.name ASC, u.id ASC`,
      [courseId]
    );

    // 4. Получаем все сданные работы по всем заданиям этого курса
    const [submissions] = await pool.query<any[]>(
      `SELECT s.id, s.assignment_id, s.student_id, s.status, s.score, s.submitted_at
       FROM submissions s
       JOIN assignments a ON s.assignment_id = a.id
       WHERE a.course_id = ?`,
      [courseId]
    );

    // Индексируем сданные работы по ключу: `${assignment_id}_${student_id}`
    const submissionsMap = new Map<string, any>();
    for (const sub of submissions) {
      const key = `${sub.assignment_id}_${sub.student_id}`;
      submissionsMap.set(key, sub);
    }

    // 5. Вычисляем максимальный балл по курсу
    const maxCourseScore = assignmentColumns.reduce((sum, a) => sum + a.max_score, 0);

    // 6. Формируем строки для каждого студента
    let sumOfAllTotalScores = 0;

    const studentRows: IGradebookStudentRow[] = students.map(student => {
      let studentTotalScore = 0;

      const grades: IGradebookItem[] = assignmentColumns.map(assignment => {
        const key = `${assignment.id}_${student.id}`;
        const sub = submissionsMap.get(key);

        if (!sub) {
          return {
            assignment_id: assignment.id,
            assignment_title: assignment.title,
            submission_id: null,
            status: 'not_submitted',
            score: null,
            max_score: assignment.max_score,
            submitted_at: null,
            is_late: false,
          };
        }

        const submittedAt = new Date(sub.submitted_at);
        const isLate = assignment.deadline ? submittedAt.getTime() > assignment.deadline.getTime() : false;

        if (sub.score !== null && sub.score !== undefined) {
          studentTotalScore += Number(sub.score);
        }

        return {
          assignment_id: assignment.id,
          assignment_title: assignment.title,
          submission_id: sub.id,
          status: sub.status,
          score: sub.score !== null ? Number(sub.score) : null,
          max_score: assignment.max_score,
          submitted_at: submittedAt,
          is_late: isLate,
        };
      });

      sumOfAllTotalScores += studentTotalScore;

      const percentage =
        maxCourseScore > 0 ? Math.round((studentTotalScore / maxCourseScore) * 1000) / 10 : 0;

      return {
        student_id: student.id,
        student_name: student.name,
        student_email: student.email,
        grades,
        total_score: studentTotalScore,
        max_possible_score: maxCourseScore,
        percentage,
      };
    });

    // 7. Сводная статистика
    const totalStudents = studentRows.length;
    const totalAssignments = assignmentColumns.length;
    const averageScore =
      totalStudents > 0 ? Math.round((sumOfAllTotalScores / totalStudents) * 10) / 10 : 0;
    const averagePercentage =
      maxCourseScore > 0 && totalStudents > 0
        ? Math.round((averageScore / maxCourseScore) * 1000) / 10
        : 0;

    return {
      course: {
        id: course.id,
        title: course.title,
        subject: course.subject,
        teacher_id: course.teacher_id,
      },
      assignments: assignmentColumns,
      students: studentRows,
      summary: {
        total_students: totalStudents,
        total_assignments: totalAssignments,
        max_course_score: maxCourseScore,
        average_score: averageScore,
        average_percentage: averagePercentage,
      },
    };
  }

  /**
   * Задача 6.2: Получение сводной матрицы успеваемости
   * GET /api/courses/:courseId/gradebook или GET /api/courses/:id/gradebook
   * Доступно исключительно преподавателю курса.
   */
  public static async getGradebook(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.courseId || req.params.id, 10);

    if (isNaN(courseId) || courseId <= 0) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    const gradebookData = await GradebookController.buildGradebookData(courseId, teacher.id);

    res.status(200).json({
      success: true,
      data: gradebookData,
    });
  }

  /**
   * Задача 6.2: Экспорт журнала успеваемости в CSV (с UTF-8 BOM)
   * GET /api/courses/:courseId/gradebook/export-csv или GET /api/courses/:id/gradebook/export-csv
   * Доступно исключительно преподавателю курса.
   */
  public static async exportGradebookCsv(req: Request, res: Response): Promise<void> {
    const teacher = req.user!;
    const courseId = parseInt(req.params.courseId || req.params.id, 10);

    if (isNaN(courseId) || courseId <= 0) {
      throw new AppError('Некорректный идентификатор курса', 400);
    }

    const data = await GradebookController.buildGradebookData(courseId, teacher.id);

    const rows: string[] = [];

    // 1. Формируем заголовочную строку таблицы
    // Разделитель ';' — стандарт для русскоязычной локали Excel
    const headerCols: string[] = [
      escapeCsvCell('Учащийся'),
      escapeCsvCell('Электронная почта'),
    ];

    for (const assignment of data.assignments) {
      headerCols.push(escapeCsvCell(`${assignment.title} (макс. ${assignment.max_score})`));
    }

    headerCols.push(escapeCsvCell('Всего набрано баллов'));
    headerCols.push(escapeCsvCell('Максимальный балл курса'));
    headerCols.push(escapeCsvCell('Успеваемость (%)'));

    rows.push(headerCols.join(';'));

    // 2. Формируем строки по каждому учащемуся
    for (const student of data.students) {
      const rowCols: string[] = [
        escapeCsvCell(student.student_name),
        escapeCsvCell(student.student_email),
      ];

      for (const grade of student.grades) {
        if (grade.status === 'graded') {
          const lateSuffix = grade.is_late ? ' (с опозданием)' : '';
          rowCols.push(escapeCsvCell(`${grade.score}${lateSuffix}`));
        } else if (grade.status === 'submitted') {
          const lateSuffix = grade.is_late ? ' (с опозданием)' : '';
          rowCols.push(escapeCsvCell(`На проверке${lateSuffix}`));
        } else {
          rowCols.push(escapeCsvCell('Не сдано'));
        }
      }

      rowCols.push(escapeCsvCell(student.total_score));
      rowCols.push(escapeCsvCell(student.max_possible_score));
      rowCols.push(escapeCsvCell(`${student.percentage}%`));

      rows.push(rowCols.join(';'));
    }

    // 3. Итоговая строка со средними значениями
    if (data.students.length > 0) {
      const summaryCols: string[] = [
        escapeCsvCell('Средний балл по курсу'),
        escapeCsvCell(''),
      ];

      for (const assignment of data.assignments) {
        // Средний балл по каждому конкретному заданию
        const gradedForThis = data.students
          .map(s => s.grades.find(g => g.assignment_id === assignment.id))
          .filter(g => g && g.status === 'graded' && g.score !== null) as IGradebookItem[];

        if (gradedForThis.length > 0) {
          const sum = gradedForThis.reduce((acc, curr) => acc + (curr.score || 0), 0);
          const avg = Math.round((sum / gradedForThis.length) * 10) / 10;
          summaryCols.push(escapeCsvCell(`${avg} / ${assignment.max_score}`));
        } else {
          summaryCols.push(escapeCsvCell('-'));
        }
      }

      summaryCols.push(escapeCsvCell(data.summary.average_score));
      summaryCols.push(escapeCsvCell(data.summary.max_course_score));
      summaryCols.push(escapeCsvCell(`${data.summary.average_percentage}%`));

      rows.push(summaryCols.join(';'));
    }

    // 4. Добавляем UTF-8 BOM (\uFEFF) для корректного распознавания кириллицы в Excel
    const csvContent = '\uFEFF' + rows.join('\r\n');

    // Формируем безопасное имя файла
    const safeTitle = data.course.title.replace(/[^\w\dа-яА-ЯёЁ_-]/g, '_');
    const timestamp = new Date().toISOString().slice(0, 10);
    const filename = `gradebook_${safeTitle}_${timestamp}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="gradebook_${data.course.id}_${timestamp}.csv"; filename*=UTF-8''${encodeURIComponent(filename)}`
    );

    res.status(200).send(Buffer.from(csvContent, 'utf-8'));
  }
}
