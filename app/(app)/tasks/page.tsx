import { TasksWorkspace } from "@/components/tasks/tasks-workspace";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string }>;
}) {
  const params = await searchParams;
  return <TasksWorkspace highlightTaskId={params.task} />;
}
