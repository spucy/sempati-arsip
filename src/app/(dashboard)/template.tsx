export default function DashboardTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="w-full h-full animate-page-entrance">{children}</div>;
}
