const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const GENERATED_FORM_ID_PATTERN = /^[A-Za-z0-9]{16}$/;
const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;

export const isValidFormId = (id) =>
  typeof id === "string" &&
  (UUID_PATTERN.test(id) ||
    GENERATED_FORM_ID_PATTERN.test(id) ||
    OBJECT_ID_PATTERN.test(id));
