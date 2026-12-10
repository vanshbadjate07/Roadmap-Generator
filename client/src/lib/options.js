export const LEVELS = [
    { value: 'Beginner', hint: 'New to this' },
    { value: 'Intermediate', hint: 'Know the basics' },
    { value: 'Advanced', hint: 'Want depth' },
];

export const DURATIONS = [
    { days: 7, label: '1 week' },
    { days: 14, label: '2 weeks' },
    { days: 30, label: '1 month' },
    { days: 60, label: '2 months' },
    { days: 90, label: '3 months' },
    { days: 180, label: '6 months' },
];

export const HOURS_PER_DAY = [1, 2, 3, 4, 6];

export const GOALS = [
    { value: 'job', label: 'Get job-ready', hint: 'Portfolio projects and the skills employers test for' },
    { value: 'project', label: 'Build a project', hint: 'One real project, from start to finish' },
    { value: 'fundamentals', label: 'Learn the fundamentals', hint: 'A solid base before going further' },
    { value: 'interview', label: 'Prepare for interviews', hint: 'Practice questions and mock rounds' },
];

export const GOAL_LABEL = Object.fromEntries(GOALS.map((g) => [g.value, g.label]));

export const POPULAR_TOPICS = ['Python', 'React', 'SQL', 'Machine Learning', 'Docker', 'UI/UX Design', 'Data Analysis', 'Public Speaking'];

export const durationLabel = (days) => DURATIONS.find((d) => d.days === days)?.label || `${days} days`;
