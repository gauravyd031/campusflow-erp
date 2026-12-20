import { useEffect, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../components/ui/primitives.jsx";
import { Modal } from "../../components/ui/Records.jsx";
import { api } from "../../lib/api.js";

export default function PdfReport({ request, onClose }) {
  const { route, params, title, filename } = request;
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let url;
    async function load() {
      try {
        const { data } = await api.get(route, { params, signal: controller.signal, responseType: "blob" });
        if (controller.signal.aborted) return;
        if (data.type !== "application/pdf") throw new Error("Unexpected report format");
        url = URL.createObjectURL(data);
        setPreview(url);
      } catch (failure) {
        if (controller.signal.aborted) return;
        try {
          const details = JSON.parse(await failure.response.data.text());
          setError(details.message || "The PDF could not be generated.");
        } catch {
          setError("The PDF could not be generated.");
        }
      }
    }
    load();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [route, params]);

  function save() {
    if (!preview) return;
    const link = document.createElement("a");
    link.href = preview;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    toast.success("PDF downloaded");
  }

  return (
    <Modal open onOpenChange={(open) => !open && onClose()} title={title} description="Download the PDF or open it in your browser to print.">
      {error && <p role="alert" className="login-error mb-4 text-sm">{error}</p>}
      {!preview && !error && <p role="status" className="mb-4 text-sm text-muted-foreground">Preparing PDF…</p>}
      {preview && (
        <>
          <object data={preview} type="application/pdf" aria-label={title} className="mb-4 h-[48vh] w-full rounded-control border border-border">
            <p className="p-4 text-sm text-muted-foreground">Use the PDF button below if your browser does not show the preview.</p>
          </object>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={save}><Download size={16} aria-hidden="true" />Download PDF</Button>
            <Button asChild><a href={preview} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" />Open printable PDF</a></Button>
          </div>
        </>
      )}
    </Modal>
  );
}
