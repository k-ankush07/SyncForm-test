
const DATA_SHEET_NAME = "__SYNCFORM_DATA__";

export async function readFormsFromExcel(file) {
    if (!file) {
        throw new Error("Please select an Excel file");
    }

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
        throw new Error("Please upload an .xlsx file");
    }

    const { default: ExcelJS } = await import("exceljs");

    const workbook = new ExcelJS.Workbook();
    const buffer = await file.arrayBuffer();

    await workbook.xlsx.load(buffer);

    const dataSheet = workbook.getWorksheet(DATA_SHEET_NAME);

    if (!dataSheet) {
        throw new Error(
            "This Excel file is not a supported SyncForm export. Please export your forms again using the latest version."
        );
    }

    const chunksByForm = new Map();

    dataSheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;

        const formIndex = Number(row.getCell(1).value);
        const chunkIndex = Number(row.getCell(2).value);
        const chunk = row.getCell(3).value;

        if (
            !Number.isInteger(formIndex) ||
            !Number.isInteger(chunkIndex) ||
            typeof chunk !== "string"
        ) {
            throw new Error(`Invalid Excel data at row ${rowNumber}`);
        }

        if (!chunksByForm.has(formIndex)) {
            chunksByForm.set(formIndex, new Map());
        }

        const chunks = chunksByForm.get(formIndex);

        if (chunks.has(chunkIndex)) {
            throw new Error("Duplicate Excel data detected");
        }

        chunks.set(chunkIndex, chunk);
    });

    if (chunksByForm.size === 0) {
        throw new Error("No forms found in this Excel file");
    }

    const forms = [];

    const sortedIndexes = [...chunksByForm.keys()].sort((a, b) => a - b);

    sortedIndexes.forEach((formIndex) => {
        const chunks = chunksByForm.get(formIndex);
        const sortedChunks = [...chunks.entries()].sort((a, b) => a[0] - b[0]);

        sortedChunks.forEach(([chunkIndex], index) => {
            if (chunkIndex !== index) {
                throw new Error("Excel data is incomplete or corrupted");
            }
        });

        const json = sortedChunks.map(([, value]) => value).join("");

        let form;

        try {
            form = JSON.parse(json);
        } catch {
            throw new Error(`Unable to read form ${formIndex + 1} from Excel`);
        }

        if (
            !form ||
            typeof form !== "object" ||
            Array.isArray(form) ||
            typeof form.title !== "string" ||
            !form.title.trim() ||
            !form.formData ||
            typeof form.formData !== "object" ||
            Array.isArray(form.formData)
        ) {
            throw new Error(`Form ${formIndex + 1} contains invalid data`);
        }

        forms.push({
            title: form.title.trim(),
            name: form.name || form.title,
            templateId: form.templateId ?? null,
            formData: form.formData,
        });
    });

    return forms;
}
