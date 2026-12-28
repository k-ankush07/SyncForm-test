// Excel export: one sheet per form, showing the complete document as a report.

const CELL_LIMIT = 32767;

const isObject = (v) => Object.prototype.toString.call(v) === "[object Object]";

// Name of one list item, for example "Field 1 - First Name".
function itemTitle(listKey, item, index) {
    const word = listKey.replace(/s$/, "");
    const title = `${word.charAt(0).toUpperCase()}${word.slice(1)} ${index + 1}`;
    return isObject(item) && item.label && item.label !== title ? `${title} - ${item.label}` : title;
}

function addLine(sheet, name, value, depth) {
    const row = sheet.addRow([name, value]);
    row.getCell(1).alignment = { indent: depth, vertical: "top" };
    row.getCell(2).alignment = { wrapText: true, vertical: "top", horizontal: "left" };
    return row;
}

function addSection(sheet, name, depth) {
    const row = addLine(sheet, name, "", depth);
    row.font = { bold: true };
    [1, 2].forEach((column) => {
        row.getCell(column).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: depth === 0 ? "FFD9E2F3" : "FFF2F2F2" },
        };
    });
}

// Writes any value: objects and lists become sections, everything else a line.
function addValue(sheet, key, value, depth, name = key) {
    if (Array.isArray(value) && value.length > 0) {
        addSection(sheet, name, depth);
        value.forEach((item, index) =>
            addValue(sheet, key, item, depth + 1, itemTitle(key, item, index))
        );
    } else if (isObject(value) && Object.keys(value).length > 0) {
        addSection(sheet, name, depth);
        Object.entries(value).forEach(([childKey, child]) =>
            addValue(sheet, childKey, child, depth + 1)
        );
    } else if (value === null || value === undefined) {
        addLine(sheet, name, "(none)", depth);
    } else if (value === "" || (typeof value === "object" && Object.keys(value).length === 0)) {
        addLine(sheet, name, "(empty)", depth);
    } else if (typeof value === "string") {
        // A cell holds 32,767 characters, so longer text continues on the next row.
        for (let i = 0; i < value.length; i += CELL_LIMIT) {
            addLine(sheet, i === 0 ? name : `${name} (continued)`, value.slice(i, i + CELL_LIMIT), depth);
        }
    } else {
        addLine(sheet, name, value, depth);
    }
}

// Tab names: max 31 characters, some symbols not allowed, must be unique.
function sheetName(workbook, wanted) {
    const clean = wanted.replace(/[\\/?*[\]:']/g, " ").trim().slice(0, 31) || "Form";
    let name = clean;
    for (let i = 2; workbook.worksheets.some((s) => s.name.toLowerCase() === name.toLowerCase()); i++) {
        name = `${clean.slice(0, 26)} ${i}`;
    }
    return name;
}

export function buildWorkbook(ExcelJS, forms) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "SyncForm";

    forms.forEach((form) => {
        const formName = String(form.name || form.title || "Untitled form");
        const sheet = workbook.addWorksheet(sheetName(workbook, formName), {
            views: [{ state: "frozen", ySplit: 1 }],
            pageSetup: { fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
        });
        sheet.columns = [{ width: 48 }, { width: 80 }];

        const header = sheet.addRow(["Property", "Value"]);
        header.font = { bold: true };

        Object.entries(form).forEach(([key, value]) => addValue(sheet, key, value, 0));
    });

    return workbook;
}

export async function downloadExcel(forms) {
    if (!Array.isArray(forms) || forms.length === 0) {
        throw new Error("No form data available for export");
    }

    const { default: ExcelJS } = await import("exceljs");
    const buffer = await buildWorkbook(ExcelJS, forms).xlsx.writeBuffer();

    const url = URL.createObjectURL(
        new Blob([buffer], {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `forms-export-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}