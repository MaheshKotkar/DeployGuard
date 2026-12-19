import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../services/api";
import { Plus, Search, Pencil, X } from "lucide-react";
import { toast } from "sonner";

const emptyForm = () => ({
  name: "",
  slug: "",
  description: "",
  repositoryUrl: "",
  technologyStack: ""
});

function validateForm(form, editing) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = "Application name must be at least 2 characters.";
  if (form.name.trim().length > 100) errors.name = "Application name must be 100 characters or fewer.";
  if (!editing && !/^[a-z0-9-]{2,100}$/.test(form.slug.trim().toLowerCase())) {
    errors.slug = "Use 2-100 lowercase letters, numbers, or hyphens.";
  }
  if (form.description.trim().length < 3) errors.description = "Description must be at least 3 characters.";
  if (form.description.trim().length > 1000) errors.description = "Description must be 1000 characters or fewer.";
  if (form.repositoryUrl.trim()) {
    try {
      const url = new URL(form.repositoryUrl.trim());
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Unsupported protocol");
    } catch {
      errors.repositoryUrl = "Enter a valid HTTP or HTTPS repository URL.";
    }
  }
  return errors;
}

export default function Applications() {
  const queryClient = useQueryClient();
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchText]);

  const apps = useQuery({
    queryKey: ["apps", search],
    queryFn: () => api.get("/applications", { params: { search } }).then((response) => response.data.data)
  });

  const save = useMutation({
    mutationFn: ({ id, body }) => id ? api.patch(`/applications/${id}`, body) : api.post("/applications", body),
    onSuccess: (response) => {
      toast.success(response.data.message || (editingId ? "Application updated" : "Application created"));
      setOpen(false);
      setEditingId(null);
      setForm(emptyForm());
      setErrors({});
      setFormError("");
      queryClient.invalidateQueries({ queryKey: ["apps"] });
    },
    onError: (error) => {
      const data = error.response?.data;
      const fieldErrors = {};
      for (const issue of data?.errors || []) {
        const field = issue.field || issue.path?.[0];
        if (field) fieldErrors[field] = issue.message;
      }
      setErrors(fieldErrors);
      setFormError(data?.message || "Unable to save application. Check the form and try again.");
      toast.error(fieldErrors.slug || data?.message || "Unable to save application");
    }
  });

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError("");
  };

  const startCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setErrors({});
    setFormError("");
    setOpen(true);
  };

  const startEdit = (app) => {
    setEditingId(app._id);
    setForm({
      name: app.name || "",
      slug: app.slug || "",
      description: app.description || "",
      repositoryUrl: app.repositoryUrl || "",
      technologyStack: (app.technologyStack || []).join(", ")
    });
    setErrors({});
    setFormError("");
    setOpen(true);
  };

  const closeForm = () => {
    setOpen(false);
    setEditingId(null);
    setForm(emptyForm());
    setErrors({});
    setFormError("");
  };

  const submit = (event) => {
    event.preventDefault();
    const normalized = {
      ...form,
      name: form.name.trim(),
      slug: form.slug.trim().toLowerCase(),
      description: form.description.trim(),
      repositoryUrl: form.repositoryUrl.trim(),
      technologyStack: form.technologyStack.split(",").map((item) => item.trim()).filter(Boolean)
    };
    const validationErrors = validateForm({ ...normalized, technologyStack: form.technologyStack }, editingId);
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      setFormError("Please correct the highlighted fields.");
      return;
    }
    const body = {
      name: normalized.name,
      description: normalized.description,
      repositoryUrl: normalized.repositoryUrl,
      technologyStack: normalized.technologyStack
    };
    if (!editingId) {
      body.slug = normalized.slug;
      body.currentVersions = { development: "0.1.0", staging: "0.1.0", production: "0.1.0" };
    }
    save.mutate({ id: editingId, body });
  };

  return (
    <div className="content">
      <div className="page-head">
        <div><span className="page-eyebrow">SERVICE CATALOG</span><h1>Applications</h1><p>Manage registered services, repositories and environment versions.</p></div>
        <button className="button primary" onClick={open ? closeForm : startCreate}>
          {open ? <X size={16} /> : <Plus size={16} />}{open ? "Close" : "Create application"}
        </button>
      </div>

      {open && (
        <form className="card section form application-form" onSubmit={submit} noValidate>
          <div className="application-form-heading"><div><span className="page-eyebrow">{editingId ? "SERVICE SETTINGS" : "NEW SERVICE"}</span><h2>{editingId ? "Edit application" : "Create application"}</h2><p>Keep service ownership and release metadata up to date.</p></div></div>
          {formError && <p className="error" role="alert">{formError}</p>}
          <div className="form-grid">
            <div className="field">
              <label htmlFor="application-name">Application name</label>
              <input id="application-name" value={form.name} onChange={(event) => updateField("name", event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "application-name-error" : undefined} />
              {errors.name && <span id="application-name-error" className="error" role="alert">{errors.name}</span>}
            </div>
            <div className="field">
              <label htmlFor="application-slug">Unique slug</label>
              <input id="application-slug" value={form.slug} disabled={Boolean(editingId)} onChange={(event) => updateField("slug", event.target.value)} aria-invalid={Boolean(errors.slug)} aria-describedby={errors.slug ? "application-slug-error" : undefined} />
              {errors.slug && <span id="application-slug-error" className="error" role="alert">{errors.slug}</span>}
            </div>
          </div>
          <div className="field">
            <label htmlFor="application-description">Description</label>
            <textarea id="application-description" value={form.description} onChange={(event) => updateField("description", event.target.value)} aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "application-description-error" : undefined} />
            {errors.description && <span id="application-description-error" className="error" role="alert">{errors.description}</span>}
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="application-repository">Repository URL</label>
              <input id="application-repository" type="text" inputMode="url" placeholder="https://github.com/org/repository" value={form.repositoryUrl} onChange={(event) => updateField("repositoryUrl", event.target.value)} aria-invalid={Boolean(errors.repositoryUrl)} aria-describedby={errors.repositoryUrl ? "application-repository-error" : undefined} />
              {errors.repositoryUrl && <span id="application-repository-error" className="error" role="alert">{errors.repositoryUrl}</span>}
            </div>
            <div className="field">
              <label htmlFor="application-stack">Technology stack</label>
              <input id="application-stack" value={form.technologyStack} onChange={(event) => updateField("technologyStack", event.target.value)} placeholder="Node.js, React, MongoDB" />
            </div>
          </div>
          <div className="application-form-actions">
            <button className="button" type="button" onClick={closeForm}>Cancel</button>
            <button className="button primary" disabled={save.isPending}>
              {save.isPending ? "Saving..." : editingId ? "Save changes" : "Create application"}
            </button>
          </div>
        </form>
      )}

      <div className="card section application-list-card">
        <div className="application-list-heading"><div><h2>Registered applications</h2><p>Services available for deployment requests</p></div><span className="application-count">{apps.data?.length ?? 0}</span></div>
        <div className="field application-search-field">
          <label htmlFor="application-search"><Search size={14} /> Search applications</label>
          <input id="application-search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Name or slug" />
        </div>
        {apps.isLoading ? <div className="empty">Loading applications...</div> :
          apps.isError ? <div className="empty" role="alert">Applications could not be loaded. Check your connection and try again.</div> :
            apps.data?.length ? (
              <div className="application-grid">
                {apps.data.map((app) => (
                  <article className="card application-card" key={app._id}>
                    <div className="application-card-heading">
                      <div className="application-mark">{app.name?.slice(0, 1)?.toUpperCase() || "A"}</div>
                      <div className="application-identity"><h3>{app.name}</h3><span>{app.slug}</span></div>
                      <button className="icon-button" onClick={() => startEdit(app)} aria-label={`Edit ${app.name}`} title="Edit application"><Pencil size={16} /></button>
                    </div>
                    <p className="application-description">{app.description}</p>
                    <div className="application-versions">
                      <div><span>Development</span><b>{app.currentVersions?.development || "—"}</b></div>
                      <div><span>Staging</span><b>{app.currentVersions?.staging || "—"}</b></div>
                      <div><span>Production</span><b>{app.currentVersions?.production || "—"}</b></div>
                    </div>
                    <div className="application-card-footer">
                      <div className="technology-tags">{app.technologyStack?.length ? app.technologyStack.slice(0, 3).map((technology) => <span key={technology}>{technology}</span>) : <span className="muted-tag">Stack not specified</span>}</div>
                      {app.repositoryUrl && <a className="repository-link" href={app.repositoryUrl} target="_blank" rel="noreferrer">Repository</a>}
                    </div>
                  </article>
                ))}
              </div>
            ) : <div className="empty">No applications found</div>}
      </div>
    </div>
  );
}
