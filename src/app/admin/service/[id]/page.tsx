import { supabase } from "../../../../lib/supabase";
import ServiceUploadView from "../../../../components/ServiceUploadView";

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const { data: service, error } = await supabase
    .from("services")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !service) {
    return (
      <div className="p-10">
        <h1 className="text-2xl font-serif text-[#212A3E]">
          Service not found
        </h1>
        <p className="text-slate-500 mt-2">
          It may have been deleted or the link is wrong.
        </p>
      </div>
    );
  }

  return (
    <ServiceUploadView
      serviceId={service.id}
      title={service.title}
      date={formatDate(service.service_date)}
    />
  );
}
