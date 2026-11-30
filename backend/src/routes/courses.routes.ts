import { Router } from 'express';
import { CoursesController } from '../controllers/courses.controller';
import { GradebookController } from '../controllers/gradebook.controller';
import { authenticate, requireTeacher, requireStudent, requireActiveRole } from '../middlewares/auth.middleware';
import { asyncHandler } from '../middlewares/errorHandler';
import { materialsRouter } from './materials.routes';
import { assignmentsRouter } from './assignments.routes';

export const coursesRouter = Router();

// Задача 3.3: Вступление в курс по коду (только Учащийся)
coursesRouter.post('/join-by-code', authenticate, requireStudent, asyncHandler(CoursesController.joinByCode));

// Создание курса (только Преподаватель)
coursesRouter.post('/', authenticate, requireTeacher, asyncHandler(CoursesController.createCourse));

// Получение списка курсов (для Преподавателя — созданные им, для Учащегося — в которые вступил)
coursesRouter.get('/', authenticate, requireActiveRole, asyncHandler(CoursesController.getCourses));

// Получение подробной информации о конкретном курсе
coursesRouter.get('/:id', authenticate, requireActiveRole, asyncHandler(CoursesController.getCourseById));

// Редактирование курса (только создатель-преподаватель)
coursesRouter.patch('/:id', authenticate, requireTeacher, asyncHandler(CoursesController.updateCourse));
coursesRouter.put('/:id', authenticate, requireTeacher, asyncHandler(CoursesController.updateCourse));

// Удаление курса (только создатель-преподаватель)
coursesRouter.delete('/:id', authenticate, requireTeacher, asyncHandler(CoursesController.deleteCourse));

// Задача 3.2: Приглашение учащегося по Email (только создатель-преподаватель)
coursesRouter.post('/:id/invite', authenticate, requireTeacher, asyncHandler(CoursesController.inviteStudent));

// Получение списка участников курса (Преподаватель или зачисленный Учащийся)
coursesRouter.get('/:id/members', authenticate, requireActiveRole, asyncHandler(CoursesController.getCourseMembers));

// Удаление участника из курса / отзыв приглашения (только создатель-преподаватель)
coursesRouter.delete('/:id/members/:studentId', authenticate, requireTeacher, asyncHandler(CoursesController.removeMember));

// Задача 6.2: Экспорт сводного журнала успеваемости в CSV (с UTF-8 BOM для Excel)
coursesRouter.get('/:courseId/gradebook/export-csv', authenticate, requireTeacher, asyncHandler(GradebookController.exportGradebookCsv));
coursesRouter.get('/:id/gradebook/export-csv', authenticate, requireTeacher, asyncHandler(GradebookController.exportGradebookCsv));

// Задача 6.2: Сводный журнал успеваемости курса (матрица учащиеся × задания)
coursesRouter.get('/:courseId/gradebook', authenticate, requireTeacher, asyncHandler(GradebookController.getGradebook));
coursesRouter.get('/:id/gradebook', authenticate, requireTeacher, asyncHandler(GradebookController.getGradebook));

// Блок 4: Учебные материалы и объявления курса
coursesRouter.use('/:courseId/materials', materialsRouter);

// Блок 5: Учебные задания курса
coursesRouter.use('/:courseId/assignments', assignmentsRouter);
