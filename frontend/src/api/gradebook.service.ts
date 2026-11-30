/* ================================================================
   Сервис журнала успеваемости и оценок — обертки над API /api/courses/:id/gradebook
   Задача 11.1: Раздел «Оценки / Журнал» и экспорт в CSV
   ================================================================ */

import api from './index';
import type { ApiResponse, IGradebookResponse } from '@/types';

export const gradebookService = {
  /**
   * Получение сводной матрицы успеваемости курса
   * GET /api/courses/:courseId/gradebook
   */
  async getGradebook(courseId: number): Promise<IGradebookResponse> {
    const { data } = await api.get<ApiResponse<IGradebookResponse>>(
      `/courses/${courseId}/gradebook`
    );
    return data.data!;
  },

  /**
   * Запрос на скачивание журнала в формате CSV
   * GET /api/courses/:courseId/gradebook/export-csv
   */
  async exportGradebookCsv(courseId: number): Promise<Blob> {
    const response = await api.get(`/courses/${courseId}/gradebook/export-csv`, {
      responseType: 'blob',
    });
    return response.data;
  },

  /**
   * Скачивание файла CSV на устройство пользователя
   */
  async downloadGradebookCsv(courseId: number, courseTitle?: string): Promise<void> {
    let blob: Blob;

    try {
      blob = await this.exportGradebookCsv(courseId);
    } catch (err) {
      console.warn('Backend CSV endpoint unavailable, generating client-side CSV:', err);
      // Клиентская генерация CSV при автономном режиме
      const gradebook = await this.getGradebook(courseId);
      blob = generateClientGradebookCsv(gradebook);
    }

    const safeTitle = (courseTitle || `course_${courseId}`)
      .replace(/[\\/*?:"<>|]/g, '_')
      .replace(/\s+/g, '_');
    const filename = `Журнал_${safeTitle}_${new Date().toISOString().slice(0, 10)}.csv`;

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};

/**
 * Вспомогательная функция для генерации CSV на стороне клиента с UTF-8 BOM
 */
export function generateClientGradebookCsv(data: IGradebookResponse): Blob {
  const escapeCsv = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '""';
    const s = String(val);
    if (s.includes(';') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return `"${s}"`;
  };

  const rows: string[] = [];

  // Заголовок таблицы
  const headerCols: string[] = [
    escapeCsv('Учащийся'),
    escapeCsv('Электронная почта'),
  ];

  for (const a of data.assignments) {
    headerCols.push(escapeCsv(`${a.title} (макс. ${a.max_score})`));
  }

  headerCols.push(escapeCsv('Всего набрано баллов'));
  headerCols.push(escapeCsv('Максимальный балл курса'));
  headerCols.push(escapeCsv('Успеваемость (%)'));

  rows.push(headerCols.join(';'));

  // Строки учащихся
  for (const student of data.students) {
    const rowCols: string[] = [
      escapeCsv(student.student_name),
      escapeCsv(student.student_email),
    ];

    for (const grade of student.grades) {
      if (grade.status === 'graded') {
        const late = grade.is_late ? ' (с опозданием)' : '';
        rowCols.push(escapeCsv(`${grade.score}${late}`));
      } else if (grade.status === 'submitted') {
        const late = grade.is_late ? ' (с опозданием)' : '';
        rowCols.push(escapeCsv(`Сдано${late}`));
      } else {
        rowCols.push(escapeCsv('—'));
      }
    }

    rowCols.push(escapeCsv(student.total_score));
    rowCols.push(escapeCsv(student.max_possible_score));
    rowCols.push(escapeCsv(`${student.percentage}%`));

    rows.push(rowCols.join(';'));
  }

  // Строка со средними баллами по классу
  const summaryCols: string[] = [
    escapeCsv('Средний балл по курсу'),
    escapeCsv(''),
  ];

  for (const a of data.assignments) {
    const scores = data.students
      .map((s) => s.grades.find((g) => g.assignment_id === a.id)?.score)
      .filter((sc): sc is number => typeof sc === 'number');

    const avg = scores.length > 0
      ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
      : 0;

    summaryCols.push(escapeCsv(avg));
  }

  summaryCols.push(escapeCsv(data.summary.average_score));
  summaryCols.push(escapeCsv(data.summary.max_course_score));
  summaryCols.push(escapeCsv(`${data.summary.average_percentage}%`));

  rows.push(summaryCols.join(';'));

  // UTF-8 BOM для корректного распознавания кириллицы в Microsoft Excel
  const bom = '\uFEFF';
  const csvContent = bom + rows.join('\r\n');

  return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
}
