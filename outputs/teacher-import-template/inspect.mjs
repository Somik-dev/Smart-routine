import fs from 'node:fs/promises';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';
const templatePath = 'C:/Users/user/Downloads/teacher-template(1).xlsx';
const wb = await SpreadsheetFile.importXlsx(await FileBlob.load(templatePath));
const summary = await wb.inspect({kind:'workbook,sheet,table,region', maxChars:7000, tableMaxRows:15, tableMaxCols:16, tableMaxCellChars:120});
console.log(summary.ndjson);
const sheets = await wb.inspect({kind:'sheet',include:'id,name'});
console.log('SHEETS', sheets.ndjson);
for (const s of wb.worksheets.items) {
  const used = s.getUsedRange();
  console.log('USED', s.name, used?.address, JSON.stringify(used?.values));
  const preview = await wb.render({sheetName:s.name,autoCrop:'all',scale:1,format:'png'});
  await fs.writeFile(`E:/smart-routine/outputs/teacher-import-template/${s.name.replace(/[^A-Za-z0-9_-]/g,'_')}-template.png`, new Uint8Array(await preview.arrayBuffer()));
}
