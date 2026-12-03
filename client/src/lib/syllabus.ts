import { DEFAULT_COURSES } from './initialData';

type SyllabusRecord = {
  slug?: string;
  syllabus?: unknown;
  totalClasses?: unknown;
};

type SyllabusItem = {
  title?: unknown;
  topics?: unknown;
};

/**
 * Early course records stored every included topic as a separate class. Keep
 * those legacy records compatible with the class + topic-chip presentation
 * without replacing a syllabus that has already been edited correctly.
 */
function hasTopicChips(syllabus: unknown): boolean {
  if (!Array.isArray(syllabus)) return false;

  return syllabus.some((item) => {
    const topics = (item as SyllabusItem)?.topics;
    return Array.isArray(topics) && topics.some((topic) => typeof topic === 'string' && topic.trim().length > 0);
  });
}

function groupLegacyTopics(syllabus: unknown, totalClasses: unknown) {
  if (!Array.isArray(syllabus)) return null;

  const items = syllabus as SyllabusItem[];
  const classCount = Number(totalClasses);
  const isTopicless = items.every(
    (item) =>
      typeof item?.title === 'string' &&
      (!Array.isArray(item.topics) || item.topics.length === 0)
  );

  // A legacy record with more rows than advertised live classes stored one
  // class title followed by its topics as individual rows. Re-group those rows
  // while retaining every original piece of text.
  if (!isTopicless || !Number.isInteger(classCount) || classCount < 1 || items.length <= classCount) {
    return null;
  }

  const baseGroupSize = Math.floor(items.length / classCount);
  let extraItems = items.length % classCount;
  let cursor = 0;

  return Array.from({ length: classCount }, (_, index) => {
    const groupSize = baseGroupSize + (extraItems-- > 0 ? 1 : 0);
    const group = items.slice(cursor, cursor + groupSize);
    cursor += groupSize;

    return {
      classNumber: index + 1,
      title: String(group[0].title).trim(),
      topics: group.slice(1).map((item) => String(item.title).trim()).filter(Boolean),
    };
  });
}

export function normalizeCourseSyllabus<T extends object>(course: T): T {
  const syllabusRecord = course as T & SyllabusRecord;

  if (!syllabusRecord?.slug || hasTopicChips(syllabusRecord.syllabus)) return course;

  const canonicalCourse = DEFAULT_COURSES.find((item) => item.slug === syllabusRecord.slug);
  if (canonicalCourse) {
    return {
      ...course,
      syllabus: canonicalCourse.syllabus.map((item) => ({
        classNumber: item.classNumber,
        title: item.title,
        topics: [...item.topics],
      })),
    } as T;
  }

  const groupedSyllabus = groupLegacyTopics(syllabusRecord.syllabus, syllabusRecord.totalClasses);
  return groupedSyllabus ? ({ ...course, syllabus: groupedSyllabus } as T) : course;
}

export function normalizeCourseSyllabi<T extends object>(courses: T[]): T[] {
  return courses.map(normalizeCourseSyllabus);
}
