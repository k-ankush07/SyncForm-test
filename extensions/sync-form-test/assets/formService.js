
const formUrl = (id) => `/apps/syncform/forms/${encodeURIComponent(id)}`;

export const submitUrl = (id) => `${formUrl(id)}/submit`;

const requests = new Map();

export function fetchForm(formId) {
  if (!requests.has(formId)) {
    requests.set(formId, fetch(formUrl(formId))
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to load form.");
        }
        return result.form;
      })
      .catch((error) => {
        requests.delete(formId);
        throw error;
      }));
  }

  return requests.get(formId);
}
