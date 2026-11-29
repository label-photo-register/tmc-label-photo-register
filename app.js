/* Label Photo Register V2.4.22 — local-first photo grouping + field-aware browser OCR */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const form = $('record-form');
  const FIELD_KEYS = ['labelNo','lotNo','warehouseNo','location','description','spec','partNo','netKg']; // Preserve all existing record fields; newly added fields default to blank for older records.
  const DB_NAME = 'tmc_label_photo_register_1';
  const STORE = 'labels';
  let db;
  let records = [];
  let draft = freshRecord();
  let workerPromise;
  let busy = false;
  let chosenSlot = 0;
  const urlCache = new WeakMap();
  let toastTimer;

  const TRANSLATIONS = {"zh":{"brandSub":"智能标签照片登记 · V2.4.22","localOnly":"仅储存在本机","language":"语言","eyebrow":"仓库 · 标签照片记录","heroMain":"一个标签，一组照片，","heroEm":"自动填写资料。","heroDesc":"拍摄标签照片自动读取 Label / Lot / Part / Net 等字段，再加入 1–2 张物料照片。每个标签固定为独立一组，导出 Excel 时 2–3 张小照片直接放在 Label No. 前面，整组资料都在同一行。","newLabel":"＋ 新增标签","savedLabels":"已保存的标签","groupsUnit":"组资料","searchPlaceholder":"搜索 Label / Lot / Part…","searchAria":"搜索记录","noRecords":"暂无记录。先拍一张标签照片吧。","exportHeading":"批量导出","excelButton":"↓ Excel（照片与资料同一行）","zipButton":"↓ 照片 + 资料 ZIP 备份","importButton":"↑ 导入 ZIP 备份","backupHelp":"支持每组 2–3 张照片。建议定期备份；浏览器资料不会自动同步到其他设备。","captureHeading":"拍摄 / 选择照片","captureDesc":"第 1 张是标签，另外 1–2 张是同一物料的照片。","photoLabel":"标签照片","photoMaterial":"物料照片","photoOptional":"其他角度照片","photoLabelHelp":"必需 · 用于自动识别","photoMaterialHelp":"必需 · 与标签同一组","photoOptionalHelp":"可选 · 最多 3 张","notSelected":"尚未选择","camera":"拍照","upload":"上传","remove":"删除","ocrHeading":"标签识别（OCR）","ocrIntro":"上传标签照片后，系统会定位横线并逐行加强识别品名与规格。","ocrAgain":"↻ 重新识别","ocrRawSummary":"查看识别原文（用于检查不清楚的字段）","ocrNoText":"暂无识别内容","detailsHeading":"标签资料","detailsDesc":"自动填写后仍可手动修正。重量、料号与批号会按原格式保存。","required":"* 必填","fieldDescription":"Description / 品名","fieldSpec":"Spec / 规格","fieldPart":"Part No. / 料号","fieldNet":"Net Weight (KG)","phLabel":"例如 000001","phLot":"例如 50077-2606-02","phDesc":"识别到的完整品名","phSpec":"例如 Mixed","phPart":"例如 1234567890123","phNet":"例如 100.000","formNew":"当前为新记录","clearButton":"清空 / 新增","saveButton":"✓ 保存这一组（2–3 张）","footerPrivacy":"图片自动识别在本机浏览器执行，图片不会上传至服务器。OCR 及 Excel 导出所需程序首次使用时需联网加载。","footerCaution":"识别可能受拍照角度、光线及标签字体影响，请在保存前检查关键字段。","progressProcessing":"处理中…","progressWait":"请勿关闭页面","pageDescription":"标签拍照识别，每个标签绑定 2–3 张照片，导出含照片的 Excel。","photoUnit":"张","photoShortUnit":"张照片","photoAltLabel":"标签","photoAltMaterial":"物料","photoAltOther":"其他角度","photoFallback":"照片 {n}","searchNone":"没有找到符合的标签。","previewAlt":"标签缩略图","unnamedLabel":"未命名标签","photosCount":"{n} 张照片","ocrSaved":"已保存上次识别结果，可重新识别。","ocrUploadInitial":"上传第 1 张照片后自动识别；识别后请核对资料。","formEditing":"编辑已保存的记录","errNoIndexedDB":"此浏览器不支持本机数据库 IndexedDB","errDbUnavailable":"数据库不可用，请在 HTTPS/GitHub Pages 上打开应用","errReadPhoto":"无法读取照片文件","errCompressPhoto":"无法压缩照片","busyPhoto":"正在处理照片，请完成当前操作。","chooseImage":"请选择照片图片文件。","imageTooBig":"图片超过 35MB，请先压缩。","loadingPhoto":"正在读取照片","photoNumberFile":"第 {n} 张：{file}","addedPhoto":"第 {n} 张照片已加入当前标签组","photoFail":"读取照片失败：{error}","needLabelPhoto":"请先拍摄标签照片（第 1 张）。","ocrInitializing":"识别标签中","ocrDownload":"第一次使用需要下载 OCR 语言识别文件；照片只在本机处理。","ocrLibraryMissing":"OCR 程序尚未载入，请确认设备有联网并刷新网页。","ocrRecognizing":"正在识别标签","ocrPercent":"文字识别 {pct}%","ocrReadFields":"读取标签的号码、日期、重量…","ocrDetailTitle":"加强品名与规格识别","ocrDetailDesc":"正在定位标签横线、逐行增强识别 Description 和 Spec…","ocrNone":"未识别到文字","ocrStatusDone":"已识别 {n} 个字段{confidence}。请核对 Lot / Description / Spec / Part / Net。","confidence":" · 文本置信度 {pct}%","ocrMissing":"仍未可靠读取：{fields}。请看标签照片核对并手动填写，不会猜测缺失内容。","ocrFew":"本张标签识别较少：请确保照片清楚、光线充足并正对标签，或在下方手动修改资料。","ocrFinished":"自动识别完成：找到 {n} 项字段，请核对准确性。","ocrFailure":"OCR 识别未完成：{error}。可手动输入标签资料，照片仍能保存。","ocrFailureStatus":"识别失败，可手动填写或重试。","needLabelNo":"请填写 Label No.","needTwoPhotos":"每个标签必须包含：标签照片（1）和物料照片（2）；第 3 张可选。","needTwoNotice":"保存前须至少放入标签照片 + 物料照片，共 2 张；最多 3 张。","confirmDuplicate":"Label {label} 已保存过 {n} 组。确定仍要新增另一组照片吗？","savedState":"已保存 · 可继续修改","savedToast":"Label {label} 已保存（{n} 张照片）。","saveFail":"保存失败：{error}。可尝试减少照片大小、检查浏览器储存空间。","confirmDelete":"确定要删除 Label {label} 的整组记录和所有照片吗？删除后无法撤销。","deletedToast":"已删除这组标签和照片。","noExcelRecords":"没有已保存的标签可导出。","excelMissing":"Excel 程序未加载。请连接互联网后刷新网页重试。","excelTitle":"制作 Excel 文件","excelBuilding":"正在建立照片与标签同一行的表格…","excelPhotoTitle":"正在把小照片插入 Excel","excelPhotoDetail":"Label {label} · 第 {i}/{total} 组","excelWrapping":"正在生成 Excel 文件","excelWrappingDesc":"正在封装单张工作表及所有嵌入照片…","excelDone":"Excel 导出完成：{n} 组，照片与资料全部在同一张工作表。","excelFail":"Excel 导出失败：{error}","noBackupRecords":"没有已保存的标签可备份。","zipMissing":"ZIP 程序未加载。请连接互联网后刷新重试。","zipTitle":"制作照片备份","zipDescription":"包含应用保存的高清照片及完整记录","zipProgress":"整理 Label {label} ({i}/{total})","zipCompress":"正在压缩照片","zipPercent":"已完成 {pct}%","zipDone":"ZIP 备份完成，包含所有照片和资料。","zipFail":"ZIP 导出失败：{error}","importTitle":"读取备份","importChecking":"正在检查 ZIP 内容","errNoManifest":"ZIP 内没有 records.json，这不是 TMC 应用备份。","errBadBackup":"备份格式不正确","importConfirm":"备份包含 {n} 组标签。导入后同编号 ID 的记录会更新，其他记录保留。是否继续？","errInvalidPhotoPath":"备份照片路径不正确","errMissingPhoto":"备份照片缺失：{path}","importRestoring":"恢复标签记录","importDone":"备份导入完成：{n} 组标签。","importFail":"导入备份失败：{error}","deleteButton":"删除本组","ocrAfterRemove":"上传标签照片后自动识别。","errLocalStorage":"无法使用本机储存：{error}。请使用最新版 Chrome / Edge 并允许网站储存资料。","warningFile":"当前使用 file:// 方式打开；建议将整个文件夹部署到 GitHub Pages（HTTPS），以便 OCR、保存及 PWA 更稳定。","languageChanged":"语言已切换。"},"en":{"brandSub":"Smart Label Photo Register · V2.4.22","localOnly":"Saved on this device only","language":"Language","eyebrow":"WAREHOUSE · LABEL PHOTO RECORD","heroMain":"One label, one photo group,","heroEm":"details filled automatically.","heroDesc":"Photograph the label to read Label / Lot / Part / Net automatically, then add 1–2 photos of the same material. Each label is saved as its own group. In Excel, 2–3 small photos appear before Label No., all on one row.","newLabel":"＋ New label","savedLabels":"Saved labels","groupsUnit":"groups","searchPlaceholder":"Search Label / Lot / Part…","searchAria":"Search records","noRecords":"No records yet. Start by photographing a label.","exportHeading":"Export & backup","excelButton":"↓ Excel (photos and details in one row)","zipButton":"↓ ZIP backup (photos + data)","importButton":"↑ Import ZIP backup","backupHelp":"2–3 photos per group. Back up regularly; browser data is not automatically synced to other devices.","captureHeading":"Take / choose photos","captureDesc":"Photo 1 is the label; photos 2–3 show the same material.","photoLabel":"Label photo","photoMaterial":"Material photo","photoOptional":"Another angle","photoLabelHelp":"Required · for automatic OCR","photoMaterialHelp":"Required · same label group","photoOptionalHelp":"Optional · maximum 3 photos","notSelected":"Not selected","camera":"Camera","upload":"Upload","remove":"Remove","ocrHeading":"Label recognition (OCR)","ocrIntro":"Photo 1 is recognized automatically. Description and Spec use line-by-line scanning between printed rules.","ocrAgain":"↻ Recognize again","ocrRawSummary":"Show raw OCR text (to review unclear fields)","ocrNoText":"No OCR text yet","detailsHeading":"Label details","detailsDesc":"Automatically filled details can still be edited. Weight, part number and lot number keep their original formatting.","required":"* Required","fieldDescription":"Description","fieldSpec":"Spec","fieldPart":"Part No.","fieldNet":"Net Weight (KG)","phLabel":"e.g. 000001","phLot":"e.g. 50077-2606-02","phDesc":"Full description from OCR","phSpec":"e.g. Mixed","phPart":"e.g. 1234567890123","phNet":"e.g. 100.000","formNew":"New record","clearButton":"Clear / new","saveButton":"✓ Save group (2–3 photos)","footerPrivacy":"Image recognition runs in your browser. Photos are not uploaded to our server. An internet connection is required to load OCR and Excel libraries for first use.","footerCaution":"OCR accuracy depends on camera angle, lighting and label print. Check important fields before saving.","progressProcessing":"Processing…","progressWait":"Do not close this page","pageDescription":"Recognize labels, save 2–3 photos per label, and export them together to Excel.","photoUnit":"photos","photoShortUnit":"photos","photoAltLabel":"Label","photoAltMaterial":"Material","photoAltOther":"Another angle","photoFallback":"Photo {n}","searchNone":"No matching labels found.","previewAlt":"Label thumbnail","unnamedLabel":"Unnamed label","photosCount":"{n} photos","ocrSaved":"Previous OCR result is saved; you can recognize again.","ocrUploadInitial":"Upload Photo 1 to start OCR; check the details afterward.","formEditing":"Editing saved record","errNoIndexedDB":"This browser does not support IndexedDB local storage","errDbUnavailable":"Database unavailable. Open the app on HTTPS/GitHub Pages","errReadPhoto":"Cannot read image file","errCompressPhoto":"Cannot compress image","busyPhoto":"A photo is being processed. Finish the current task first.","chooseImage":"Please select an image file.","imageTooBig":"Image exceeds 35 MB. Compress it first.","loadingPhoto":"Reading photo","photoNumberFile":"Photo {n}: {file}","addedPhoto":"Photo {n} added to the current label group","photoFail":"Could not read photo: {error}","needLabelPhoto":"Photograph the label first (Photo 1).","ocrInitializing":"Recognizing label","ocrDownload":"OCR language files download on first use. Photos are processed locally.","ocrLibraryMissing":"OCR library not loaded. Check internet access and refresh.","ocrRecognizing":"Recognizing label","ocrPercent":"Text recognition {pct}%","ocrReadFields":"Reading label number, date and weight…","ocrDetailTitle":"Improving Description & Spec","ocrDetailDesc":"Detecting printed rules and enhancing Description / Spec line by line…","ocrNone":"No text recognized","ocrStatusDone":"{n} fields recognized{confidence}. Check Lot / Description / Spec / Part / Net.","confidence":" · text confidence {pct}%","ocrMissing":"Could not reliably read: {fields}. Check the photo and enter these fields manually; missing values will not be guessed.","ocrFew":"Only a few fields were recognized. Use a clear, well-lit, straight-on photo or edit the details manually.","ocrFinished":"OCR complete: {n} fields found. Please verify their accuracy.","ocrFailure":"OCR could not finish: {error}. You can enter details manually and still save the photos.","ocrFailureStatus":"OCR failed. Enter details manually or retry.","needLabelNo":"Please enter Label No.","needTwoPhotos":"Each label requires a label photo (1) and a material photo (2); Photo 3 is optional.","needTwoNotice":"Add both a label photo and a material photo before saving (2–3 photos total).","confirmDuplicate":"Label {label} already has {n} saved group(s). Create another group anyway?","savedState":"Saved · you may edit again","savedToast":"Label {label} saved ({n} photos).","saveFail":"Save failed: {error}. Try smaller photos or check browser storage.","confirmDelete":"Delete Label {label} and all its photos? This cannot be undone.","deletedToast":"Label group and photos deleted.","noExcelRecords":"No saved labels to export.","excelMissing":"Excel library not loaded. Connect to the internet and refresh.","excelTitle":"Creating Excel file","excelBuilding":"Preparing photos and details in the same row…","excelPhotoTitle":"Inserting small photos into Excel","excelPhotoDetail":"Label {label} · group {i}/{total}","excelWrapping":"Generating Excel file","excelWrappingDesc":"Finishing the single worksheet and embedded photos…","excelDone":"Excel exported: {n} groups, photos and details on one worksheet.","excelFail":"Excel export failed: {error}","noBackupRecords":"No saved labels to back up.","zipMissing":"ZIP library not loaded. Connect to the internet and refresh.","zipTitle":"Creating photo backup","zipDescription":"Including full-resolution saved photos and complete records","zipProgress":"Preparing Label {label} ({i}/{total})","zipCompress":"Compressing photos","zipPercent":"Completed {pct}%","zipDone":"ZIP backup complete with all photos and data.","zipFail":"ZIP export failed: {error}","importTitle":"Reading backup","importChecking":"Checking ZIP contents","errNoManifest":"No records.json in ZIP. This is not an app backup.","errBadBackup":"Invalid backup format","importConfirm":"This backup contains {n} label groups. Records with the same ID will be updated; all others remain. Continue?","errInvalidPhotoPath":"Invalid backup photo path","errMissingPhoto":"Backup photo missing: {path}","importRestoring":"Restoring label records","importDone":"Backup imported: {n} label groups.","importFail":"Backup import failed: {error}","deleteButton":"Delete group","ocrAfterRemove":"Upload a label photo for automatic recognition.","errLocalStorage":"Local storage unavailable: {error}. Use the latest Chrome / Edge and allow site storage.","warningFile":"You opened a file:// URL. Deploy the folder on GitHub Pages (HTTPS) for more reliable OCR, storage and PWA.","languageChanged":"Language changed."},"ms":{"brandSub":"Pendaftaran Foto Label Pintar · V2.4.22","localOnly":"Disimpan pada peranti ini sahaja","language":"Bahasa","eyebrow":"GUDANG · REKOD FOTO LABEL","heroMain":"Satu label, satu kumpulan foto,","heroEm":"maklumat diisi secara automatik.","heroDesc":"Ambil gambar label untuk membaca Label / Lot / Part / Net secara automatik, kemudian tambah 1–2 foto bahan yang sama. Setiap label disimpan dalam kumpulan berasingan. Dalam Excel, 2–3 foto kecil diletakkan sebelum Label No., semuanya dalam satu baris.","newLabel":"＋ Label baharu","savedLabels":"Label yang disimpan","groupsUnit":"kumpulan","searchPlaceholder":"Cari Label / Lot / Part…","searchAria":"Cari rekod","noRecords":"Belum ada rekod. Mulakan dengan mengambil foto label.","exportHeading":"Eksport & sandaran","excelButton":"↓ Excel (foto dan maklumat sebaris)","zipButton":"↓ Sandaran ZIP (foto + data)","importButton":"↑ Import sandaran ZIP","backupHelp":"2–3 foto setiap kumpulan. Buat sandaran secara berkala; data pelayar tidak disegerakkan ke peranti lain secara automatik.","captureHeading":"Ambil / pilih foto","captureDesc":"Foto pertama ialah label; 1–2 foto lagi menunjukkan bahan yang sama.","photoLabel":"Foto label","photoMaterial":"Foto bahan","photoOptional":"Sudut lain","photoLabelHelp":"Wajib · untuk pengecaman automatik","photoMaterialHelp":"Wajib · kumpulan label yang sama","photoOptionalHelp":"Pilihan · maksimum 3 foto","notSelected":"Belum dipilih","camera":"Kamera","upload":"Muat naik","remove":"Buang","ocrHeading":"Pengecaman label (OCR)","ocrIntro":"Foto pertama dikenal pasti secara automatik. Description dan Spec dibaca mengikut bahagian masing-masing pada label.","ocrAgain":"↻ Kenal pasti semula","ocrRawSummary":"Lihat teks OCR asal (untuk semak medan tidak jelas)","ocrNoText":"Belum ada teks OCR","detailsHeading":"Maklumat label","detailsDesc":"Maklumat yang diisi secara automatik masih boleh diedit. Berat, nombor bahagian dan nombor lot dikekalkan dalam format asal.","required":"* Wajib","fieldDescription":"Keterangan","fieldSpec":"Spesifikasi","fieldPart":"No. Bahagian","fieldNet":"Berat Bersih (KG)","phLabel":"cth. 000001","phLot":"cth. 50077-2606-02","phDesc":"Keterangan penuh daripada OCR","phSpec":"cth. Mixed","phPart":"cth. 1234567890123","phNet":"cth. 100.000","formNew":"Rekod baharu","clearButton":"Kosongkan / baharu","saveButton":"✓ Simpan kumpulan (2–3 foto)","footerPrivacy":"Pengecaman imej dijalankan dalam pelayar pada peranti anda. Foto tidak dimuat naik ke pelayan kami. Sambungan internet diperlukan untuk memuatkan modul OCR dan Excel pada penggunaan pertama.","footerCaution":"Ketepatan OCR bergantung pada sudut kamera, pencahayaan dan cetakan label. Semak medan penting sebelum menyimpan.","progressProcessing":"Sedang diproses…","progressWait":"Jangan tutup halaman ini","pageDescription":"Kenal pasti label, simpan 2–3 foto bagi setiap label dan eksport bersama ke Excel.","photoUnit":"foto","photoShortUnit":"foto","photoAltLabel":"Label","photoAltMaterial":"Bahan","photoAltOther":"Sudut lain","photoFallback":"Foto {n}","searchNone":"Tiada label yang sepadan.","previewAlt":"Lakaran kecil label","unnamedLabel":"Label tanpa nama","photosCount":"{n} foto","ocrSaved":"Hasil OCR terdahulu disimpan; anda boleh mengenal pasti semula.","ocrUploadInitial":"Muat naik Foto 1 untuk memulakan OCR; semak maklumat selepas itu.","formEditing":"Mengedit rekod yang disimpan","errNoIndexedDB":"Pelayar ini tidak menyokong storan setempat IndexedDB","errDbUnavailable":"Pangkalan data tidak tersedia. Buka aplikasi melalui HTTPS/GitHub Pages","errReadPhoto":"Tidak dapat membaca fail imej","errCompressPhoto":"Tidak dapat memampatkan imej","busyPhoto":"Foto sedang diproses. Selesaikan operasi semasa dahulu.","chooseImage":"Sila pilih fail imej.","imageTooBig":"Imej melebihi 35 MB. Mampatkan dahulu.","loadingPhoto":"Membaca foto","photoNumberFile":"Foto {n}: {file}","addedPhoto":"Foto {n} ditambah ke kumpulan label semasa","photoFail":"Gagal membaca foto: {error}","needLabelPhoto":"Ambil foto label terlebih dahulu (Foto 1).","ocrInitializing":"Mengenal pasti label","ocrDownload":"Fail bahasa OCR dimuat turun semasa penggunaan pertama. Foto diproses pada peranti.","ocrLibraryMissing":"Modul OCR belum dimuatkan. Semak internet dan muat semula.","ocrRecognizing":"Mengenal pasti label","ocrPercent":"Pengecaman teks {pct}%","ocrReadFields":"Membaca nombor label, tarikh dan berat…","ocrDetailTitle":"Memperbaik Keterangan & Spesifikasi","ocrDetailDesc":"Membaca Keterangan dan Spesifikasi daripada baris cetakan berasingan…","ocrNone":"Tiada teks dikenal pasti","ocrStatusDone":"{n} medan dikenal pasti{confidence}. Semak Lot / Description / Spec / Part / Net.","confidence":" · keyakinan teks {pct}%","ocrMissing":"Tidak dapat membaca dengan yakin: {fields}. Semak foto dan isi secara manual; nilai yang tiada tidak akan diteka.","ocrFew":"Hanya beberapa medan dikenal pasti. Gunakan foto yang jelas, terang dan lurus atau edit secara manual.","ocrFinished":"OCR selesai: {n} medan ditemui. Sila semak ketepatannya.","ocrFailure":"OCR tidak berjaya: {error}. Anda masih boleh mengisi maklumat secara manual dan menyimpan foto.","ocrFailureStatus":"OCR gagal. Isi secara manual atau cuba lagi.","needLabelNo":"Sila masukkan Label No.","needTwoPhotos":"Setiap label memerlukan foto label (1) dan foto bahan (2); Foto 3 adalah pilihan.","needTwoNotice":"Tambah foto label dan foto bahan sebelum menyimpan (jumlah 2–3 foto).","confirmDuplicate":"Label {label} sudah mempunyai {n} kumpulan tersimpan. Tetap cipta kumpulan baharu?","savedState":"Disimpan · boleh diedit lagi","savedToast":"Label {label} disimpan ({n} foto).","saveFail":"Gagal menyimpan: {error}. Cuba foto lebih kecil atau semak ruang storan pelayar.","confirmDelete":"Padam Label {label} bersama semua fotonya? Tindakan ini tidak boleh dibatalkan.","deletedToast":"Kumpulan label dan foto telah dipadam.","noExcelRecords":"Tiada label tersimpan untuk dieksport.","excelMissing":"Modul Excel belum dimuatkan. Sambung ke internet dan muat semula.","excelTitle":"Menjana fail Excel","excelBuilding":"Menyusun foto dan maklumat dalam baris yang sama…","excelPhotoTitle":"Memasukkan foto kecil ke dalam Excel","excelPhotoDetail":"Label {label} · kumpulan {i}/{total}","excelWrapping":"Menjana fail Excel","excelWrappingDesc":"Menyiapkan satu lembaran kerja dan foto terbenam…","excelDone":"Excel berjaya dieksport: {n} kumpulan, foto dan maklumat dalam satu lembaran kerja.","excelFail":"Eksport Excel gagal: {error}","noBackupRecords":"Tiada label tersimpan untuk disandarkan.","zipMissing":"Modul ZIP belum dimuatkan. Sambung ke internet dan muat semula.","zipTitle":"Menyediakan sandaran foto","zipDescription":"Merangkumi foto resolusi tinggi dan rekod lengkap yang disimpan","zipProgress":"Menyediakan Label {label} ({i}/{total})","zipCompress":"Memampatkan foto","zipPercent":"Selesai {pct}%","zipDone":"Sandaran ZIP selesai dengan semua foto dan maklumat.","zipFail":"Eksport ZIP gagal: {error}","importTitle":"Membaca sandaran","importChecking":"Menyemak kandungan ZIP","errNoManifest":"Tiada records.json dalam ZIP. Ini bukan sandaran aplikasi.","errBadBackup":"Format sandaran tidak sah","importConfirm":"Sandaran ini mengandungi {n} kumpulan label. Rekod dengan ID sama akan dikemas kini; rekod lain dikekalkan. Teruskan?","errInvalidPhotoPath":"Laluan foto sandaran tidak sah","errMissingPhoto":"Foto sandaran tiada: {path}","importRestoring":"Memulihkan rekod label","importDone":"Sandaran diimport: {n} kumpulan label.","importFail":"Import sandaran gagal: {error}","deleteButton":"Padam kumpulan","ocrAfterRemove":"Muat naik foto label untuk pengecaman automatik.","errLocalStorage":"Storan setempat tidak tersedia: {error}. Gunakan Chrome / Edge terkini dan benarkan storan laman.","warningFile":"Anda membuka URL file://. Terbitkan folder melalui GitHub Pages (HTTPS) untuk OCR, storan dan PWA yang lebih stabil.","languageChanged":"Bahasa telah ditukar."}};
  // Shareable Excel package for Windows. Each ZIP includes the current .xlsx data and a local desktop converter.
  Object.assign(TRANSLATIONS.zh,{
    excelShareButton:'↓ Excel 共享版（Windows 一键生成 .xlsm）',
    excelShareHelp:'下载含资料的共享 ZIP，Windows 电脑解压后双击制作工具，生成可发送的 .xlsm。首次需获准使用 Excel VBA 项目；接收者须获准启用宏，手机 Excel 不支持。',
    excelSharePackaging:'制作 Excel 共享包',
    excelSharePackageDetail:'放入标签资料、照片及 Windows 转换工具…',
    excelShareDone:'共享 ZIP 已下载。请在 Windows 电脑解压并双击 Create_Shareable_Excel.vbs 制作可发送的 .xlsm。',
    excelShareMissing:'共享包程序文件缺失，请重新部署完整 V2.2 文件夹。',
  });
  Object.assign(TRANSLATIONS.en,{
    excelShareButton:'↓ Shareable Excel (Windows .xlsm creator)',
    excelShareHelp:'Downloads a ZIP with your current Excel photos/data. Extract on Windows and double-click the included creator to make an .xlsm for colleagues. Initial IT-approved VBA access may be needed; recipients must be permitted to run macros. Mobile Excel does not support them.',
    excelSharePackaging:'Preparing Excel sharing package',
    excelSharePackageDetail:'Packing labels, embedded photos and Windows conversion tools…',
    excelShareDone:'Share ZIP downloaded. On Windows, extract and double-click Create_Shareable_Excel.vbs to create a shareable .xlsm.',
    excelShareMissing:'Share package support files are missing. Deploy the complete V2.2 folder.',
  });
  Object.assign(TRANSLATIONS.ms,{
    excelShareButton:'↓ Excel untuk Dikongsi (Windows .xlsm)',
    excelShareHelp:'Muat turun ZIP berisi data Excel dan foto. Ekstrak pada Windows dan dwiklik alat disertakan untuk hasilkan .xlsm. Kebenaran akses VBA mungkin diperlukan sekali; penerima juga perlu dibenarkan menjalankan makro. Excel telefon tidak menyokongnya.',
    excelSharePackaging:'Menyediakan pakej perkongsian Excel',
    excelSharePackageDetail:'Memasukkan rekod, foto dan alat penukaran Windows…',
    excelShareDone:'ZIP perkongsian telah dimuat turun. Pada Windows, ekstrak dan dwiklik Create_Shareable_Excel.vbs untuk menghasilkan .xlsm.',
    excelShareMissing:'Fail sokongan pakej perkongsian tiada. Terbitkan semula folder V2.2 yang lengkap.',
  });
  // Additional interface strings for the optional Windows Excel macro companion.
  TRANSLATIONS.zh.excelZoomTool = '↗ Excel 照片放大工具（Windows）';
  TRANSLATIONS.en.excelZoomTool = '↗ Excel Photo Zoom Tool (Windows)';
  TRANSLATIONS.ms.excelZoomTool = '↗ Alat Zum Foto Excel (Windows)';
  TRANSLATIONS.zh.excelZoomHelp = 'Windows 电脑版 Excel：单击小照片放大，再次点击或约 9 秒后自动归位。需要在 .xlsm 工作簿中按说明启用宏；手机 Excel 不支持宏。';
  TRANSLATIONS.en.excelZoomHelp = 'Windows desktop Excel only: click a thumbnail to enlarge, click again or wait about 9 seconds to restore. Import the provided macro into an .xlsm workbook. Mobile Excel does not run VBA.';
  TRANSLATIONS.ms.excelZoomHelp = 'Excel desktop Windows sahaja: klik foto kecil untuk besarkan; klik semula atau tunggu kira-kira 9 saat untuk kembali ke saiz asal. Import makro ke buku kerja .xlsm. Excel mudah alih tidak menyokong VBA.';
  // V2.2: Export confirmation and safe batch cleanup (all three languages).
  Object.assign(TRANSLATIONS.zh, {
    exportStatusTitle:'导出与清理', exportedCount:'已确认导出：{n} 组',
    pendingExportCount:'等待确认：{n} 组', unexportedCount:'未导出：{n} 组',
    markExportedButton:'✓ 确认导出成功（{n}）', deleteExportedButton:'删除已导出记录（{n}）',
    cleanupHelp:'先导出文件并确认已保存，再删除已导出的记录和照片；未导出的不会删除。',
    exportedStatus:'已导出', pendingExportStatus:'待确认导出', notExportedStatus:'未导出',
    exportPendingToast:'下载已启动；请先检查文件，再点击「确认导出成功」。',
    confirmMarkExported:'确认这 {n} 组标签的导出文件已完整保存、照片可查看吗？\n\n普通 Excel：请确认 .xlsx 可以打开。\n共享版：请先在 Windows 成功生成并打开最终 .xlsm。\n\n仅确认本次实际导出的记录。',
    markedExportedToast:'已确认 {n} 组导出成功，可以选择删除。',
    noPendingExport:'目前没有待确认的导出记录。请先导出 Excel。',
    noExportedRecords:'没有可以删除的已导出记录。',
    confirmBulkDelete:'将永久删除 {n} 组已确认导出的标签及全部关联照片，不能撤销！\n\n请先确认 Excel / ZIP 文件已妥善保存。\n\n未导出的标签不会删除。确定继续吗？',
    deletedExportedToast:'已清理 {n} 组已导出标签及照片；未导出的已保留。',
    confirmSingleExportedDelete:'确定删除已导出的 Label {label} 及其全部照片吗？此操作无法撤销。',
    exportedSingleDeleted:'已删除该组已导出标签和照片。',
    exportPendingStatusHelp:'下载后不会直接清除资料。浏览器无法验证文件是否真的保存，因此须由你亲自确认。',
    errCleanup:'清理失败：{error}'
  });
  Object.assign(TRANSLATIONS.en, {
    exportStatusTitle:'Export status & cleanup', exportedCount:'Confirmed exported: {n}',
    pendingExportCount:'Awaiting confirmation: {n}', unexportedCount:'Not exported: {n}',
    markExportedButton:'✓ Confirm export successful ({n})', deleteExportedButton:'Delete exported records ({n})',
    cleanupHelp:'Export and verify the file first, then delete confirmed exported records and photos. Unexported records are kept.',
    exportedStatus:'Exported', pendingExportStatus:'Awaiting export confirmation', notExportedStatus:'Not exported',
    exportPendingToast:'Download initiated. Check your file, then select Confirm export successful.',
    confirmMarkExported:'Did you fully save and check the export file for these {n} records?\n\nNormal Excel: verify that the .xlsx opens.\nShareable version: first generate and check the final .xlsm in Windows.\n\nOnly records actually included in the export will be confirmed.',
    markedExportedToast:'Confirmed {n} exported records. You can now delete them.',
    noPendingExport:'No pending export. Export Excel first.', noExportedRecords:'No confirmed exported records to delete.',
    confirmBulkDelete:'Permanently delete {n} confirmed exported label groups and ALL their photos? This cannot be undone!\n\nPlease verify the Excel / ZIP files are safely saved.\n\nUnexported records will be preserved.',
    deletedExportedToast:'Deleted {n} exported label groups and photos; unexported records were kept.',
    confirmSingleExportedDelete:'Permanently delete exported Label {label} and all its photos?',
    exportedSingleDeleted:'Exported label and its photos deleted.',
    exportPendingStatusHelp:'Downloading never deletes data automatically. The browser cannot confirm file storage, so you must verify it yourself.',
    errCleanup:'Cleanup failed: {error}'
  });
  Object.assign(TRANSLATIONS.ms, {
    exportStatusTitle:'Status eksport & pembersihan', exportedCount:'Telah disahkan eksport: {n}',
    pendingExportCount:'Menunggu pengesahan: {n}', unexportedCount:'Belum dieksport: {n}',
    markExportedButton:'✓ Sahkan eksport berjaya ({n})', deleteExportedButton:'Padam rekod dieksport ({n})',
    cleanupHelp:'Eksport dan semak fail dahulu, kemudian padam rekod dan foto yang telah disahkan. Rekod belum dieksport dikekalkan.',
    exportedStatus:'Telah dieksport', pendingExportStatus:'Menunggu pengesahan eksport', notExportedStatus:'Belum dieksport',
    exportPendingToast:'Muat turun dimulakan. Semak fail, kemudian tekan Sahkan eksport berjaya.',
    confirmMarkExported:'Adakah anda sudah menyimpan dan menyemak fail eksport bagi {n} rekod ini?\n\nExcel biasa: pastikan fail .xlsx dapat dibuka.\nVersi perkongsian: hasilkan dan semak fail .xlsm akhir di Windows dahulu.\n\nHanya rekod yang terkandung dalam eksport akan disahkan.',
    markedExportedToast:'Eksport {n} rekod disahkan. Rekod kini boleh dipadam.',
    noPendingExport:'Tiada eksport menunggu pengesahan. Eksport Excel dahulu.',
    noExportedRecords:'Tiada rekod dieksport yang disahkan untuk dipadam.',
    confirmBulkDelete:'Padam kekal {n} kumpulan label yang telah disahkan dieksport dan SEMUA fotonya? Tidak boleh dibatalkan!\n\nPastikan fail Excel / ZIP telah disimpan dengan selamat.\n\nRekod belum dieksport akan dikekalkan.',
    deletedExportedToast:'{n} kumpulan label dieksport dan fotonya dipadam; rekod belum dieksport dikekalkan.',
    confirmSingleExportedDelete:'Padam kekal Label {label} yang dieksport dan semua fotonya?',
    exportedSingleDeleted:'Label dieksport dan fotonya telah dipadam.',
    exportPendingStatusHelp:'Muat turun tidak pernah memadam data secara automatik. Pelayar tidak dapat memastikan fail telah disimpan; anda mesti menyemaknya sendiri.',
    errCleanup:'Pembersihan gagal: {error}'
  });
  Object.assign(TRANSLATIONS.zh,{ocrQrTip:'批号、料号与重量优先使用标签 QR Code；品名、规格逐行读取，识别不清时请人工核对。',qrUnavailable:'未能确认 QR Code 资料，特别请检查完整 Lot No.（含字母与连字符）。'});
  Object.assign(TRANSLATIONS.en,{ocrQrTip:'Lot, part number and weight are read from the QR code first. Description and Spec are scanned line by line; review unclear results.',qrUnavailable:'QR data could not be verified. Please check the complete Lot No., including letters and hyphens.'});
  Object.assign(TRANSLATIONS.ms,{ocrQrTip:'Lot, nombor bahagian dan berat diutamakan daripada kod QR. Keterangan dan spesifikasi dibaca baris demi baris; semak jika tidak jelas.',qrUnavailable:'Data kod QR tidak dapat disahkan. Sila semak No. Lot lengkap, termasuk huruf dan tanda sengkang.'});
  Object.assign(TRANSLATIONS.zh,{
    guidedOpen:'▣ 双区域引导识别（先品名、后规格）',precisionOpen:'▣ 单字段框选识别',precisionLaunchHelp:'自动识别不准时，圈出标签上的实际文字，单独重新识别，再确认填写。照片只在本机处理。',
    precisionTitle:'框选精准识别',precisionHelp:'选择品名或规格，用手指在标签照片上拖动圈出实际文字；请排除左侧栏名、横线和其他字段，多行文字可一起框选。',
    precisionDescription:'品名 Description',precisionSpec:'规格 Spec',precisionSelect:'在照片上拖动，框选需要识别的文字。',
    precisionRead:'重新识别框选区域',precisionApply:'确认并填入字段',precisionResult:'识别结果（可手动修改）',
    precisionAlternative:'另一种识别结果（点选替换）',precisionSafety:'对照上方裁切图片检查字母、数字及符号，修正后再点击确认。不会自动覆盖已经填写的正确资料。',
    precisionNeedPhoto:'先上传标签照片（照片 1）。',precisionNeedArea:'请先拖动框选文字区域。',precisionRunning:'正在识别框选文字…',precisionDone:'识别完成；请核对并修改文字，再点击确认。',
    precisionApplied:'已将核对后的内容填入 {field}。保存这一组前请再次检查。',precisionFail:'框选识别失败：{error}',precisionBadArea:'框选范围太小，请重新选择文字区域。',precisionNoResult:'没有识别到文字，你可以直接在结果栏输入正确内容。',precisionMissingResult:'请填写正确内容后再确认。'
  });
  Object.assign(TRANSLATIONS.en,{
    guidedOpen:'▣ Guided two-field OCR (Description → Spec)',precisionOpen:'▣ Select one field for OCR',precisionLaunchHelp:'If automatic OCR is wrong, select the actual printed text, scan just that area, and confirm before filling. Photos remain on this device.',
    precisionTitle:'Precise text selection',precisionHelp:'Choose Description or Spec, then drag over its actual text in the photo. Exclude the left captions, printed lines and other fields. Include all wrapped lines.',
    precisionDescription:'Description',precisionSpec:'Spec',precisionSelect:'Drag on the photo to select the exact text area.',
    precisionRead:'Recognize selected area',precisionApply:'Confirm & fill field',precisionResult:'OCR result (editable)',precisionAlternative:'Alternative reading (tap to use)',
    precisionSafety:'Compare with the crop above, correct letters, numbers and symbols, then confirm. Existing correct details will not be overwritten automatically.',
    precisionNeedPhoto:'Upload Label Photo 1 first.',precisionNeedArea:'Drag to select a text area first.',precisionRunning:'Recognizing selected text…',precisionDone:'OCR completed. Check and edit the text before confirming.',
    precisionApplied:'Verified text filled into {field}. Check again before saving.',precisionFail:'Selection OCR failed: {error}',precisionBadArea:'Selection is too small. Select the printed text again.',
    precisionNoResult:'No text detected. You can type the correct text in the result box.',precisionMissingResult:'Enter the correct text before confirming.'
  });
  Object.assign(TRANSLATIONS.ms,{
    guidedOpen:'▣ OCR berpandu dua medan (Keterangan → Spesifikasi)',precisionOpen:'▣ Pilih satu medan untuk OCR',precisionLaunchHelp:'Jika OCR automatik salah, pilih teks sebenar pada label, imbas kawasan itu sahaja dan sahkan. Foto kekal pada peranti ini.',
    precisionTitle:'Pilih teks dengan tepat',precisionHelp:'Pilih Keterangan atau Spesifikasi, kemudian seret pada teks sebenar dalam foto. Elakkan tajuk di sebelah kiri, garisan dan medan lain; pilih semua baris jika bersambung.',
    precisionDescription:'Keterangan',precisionSpec:'Spesifikasi',precisionSelect:'Seret pada foto untuk memilih kawasan teks.',
    precisionRead:'Imbas kawasan dipilih',precisionApply:'Sahkan dan isi medan',precisionResult:'Hasil OCR (boleh diedit)',precisionAlternative:'Bacaan alternatif (tekan untuk guna)',
    precisionSafety:'Bandingkan hasil dengan foto potongan di atas. Betulkan huruf, nombor dan simbol sebelum sahkan. Data betul sedia ada tidak ditimpa secara automatik.',
    precisionNeedPhoto:'Muat naik Foto Label 1 dahulu.',precisionNeedArea:'Seret untuk memilih kawasan teks dahulu.',precisionRunning:'Mengecam teks dipilih…',precisionDone:'OCR selesai. Semak dan edit sebelum mengesahkan.',
    precisionApplied:'Teks disahkan dimasukkan ke {field}. Semak semula sebelum simpan.',precisionFail:'Pengecaman kawasan gagal: {error}',precisionBadArea:'Kawasan terlalu kecil. Pilih semula teks pada label.',
    precisionNoResult:'Tiada teks dikesan. Anda boleh taip teks betul terus.',precisionMissingResult:'Masukkan teks betul sebelum mengesahkan.'
  });
  // Additional location fields: local data and QR Code remain editable in all 3 languages.
  Object.assign(TRANSLATIONS.zh,{fieldWarehouse:'倉庫編號',fieldLocation:'儲位',phWarehouse:'例如 WH01',phLocation:'例如 A-01-01',searchPlaceholder:'搜索 Label / Lot / 倉庫 / 儲位…'});
  Object.assign(TRANSLATIONS.en,{fieldWarehouse:'Warehouse No.',fieldLocation:'Storage Location',phWarehouse:'e.g. WH01',phLocation:'e.g. A-01-01',searchPlaceholder:'Search Label / Lot / Warehouse / Location…'});
  Object.assign(TRANSLATIONS.ms,{fieldWarehouse:'No. Gudang',fieldLocation:'Lokasi Simpanan',phWarehouse:'cth. WH01',phLocation:'cth. A-01-01',searchPlaceholder:'Cari Label / Lot / Gudang / Lokasi…'});
  // V2.4.22: reusable, per-device OCR field regions (no cloud uploads).
  Object.assign(TRANSLATIONS.zh,{templateStatusNone:'自动模板：尚未校准。请为品名和规格各框选并保存一次，以后拍照即可自动填写。',templateStatusReady:'自动模板：已校准两个字段，后续拍照自动读取。',templateStatusPartial:'自动模板：已校准 {n}/2 个字段。',templateCalibrate:'▣ 一次校准自动识别区域',templateReset:'清除自动模板',templateSaveArea:'✓ 保存此框选为自动区域',templateAreaSaved:'已保存 {field} 的自动识别区域。',templateNeedBox:'请先框选字段的完整文字区域。',templateResetConfirm:'清除本机保存的自动识别区域？现有记录和照片不会改变。',templateResetDone:'已清除自动模板。',templateReview:'模板识别无法确认文字，请使用框选识别或手动核对。'});
  Object.assign(TRANSLATIONS.en,{templateStatusNone:'Auto template: set Description and Spec regions once; future photos fill automatically.',templateStatusReady:'Auto template: both fields calibrated; future photos are read automatically.',templateStatusPartial:'Auto template: {n}/2 fields calibrated.',templateCalibrate:'▣ Set up auto OCR regions once',templateReset:'Clear auto template',templateSaveArea:'✓ Save selection as auto region',templateAreaSaved:'Saved auto region for {field}.',templateNeedBox:'Select the full text area first.',templateResetConfirm:'Clear saved OCR regions on this device? Records and photos remain unchanged.',templateResetDone:'Auto template cleared.',templateReview:'Template OCR is uncertain. Use manual selection or review the text.'});
  Object.assign(TRANSLATIONS.ms,{templateStatusNone:'Templat auto: tetapkan kawasan Keterangan dan Spesifikasi sekali untuk auto isi foto seterusnya.',templateStatusReady:'Templat auto: kedua-dua medan ditentukur; foto seterusnya dibaca automatik.',templateStatusPartial:'Templat auto: {n}/2 medan ditentukur.',templateCalibrate:'▣ Tetapkan kawasan OCR auto sekali',templateReset:'Kosongkan templat auto',templateSaveArea:'✓ Simpan pilihan sebagai kawasan auto',templateAreaSaved:'Kawasan auto {field} disimpan.',templateNeedBox:'Pilih keseluruhan kawasan teks dahulu.',templateResetConfirm:'Kosongkan kawasan OCR tersimpan pada peranti ini? Rekod dan foto dikekalkan.',templateResetDone:'Templat auto dikosongkan.',templateReview:'OCR templat tidak pasti. Pilih kawasan atau semak secara manual.'});
  const LANG_KEY = 'label_photo_register_language';
  let lang = (()=>{try{return localStorage.getItem(LANG_KEY)||'zh';}catch(_){return 'zh';}})();
  if(!Object.prototype.hasOwnProperty.call(TRANSLATIONS, lang))lang='zh';
  function t(key,params={}) {let s=TRANSLATIONS[lang][key]||TRANSLATIONS.zh[key]||key;return s.replace(/\{(\w+)\}/g,(_,name)=>params[name]===undefined?'':String(params[name]));}
  function applyLanguage(){
    document.documentElement.lang=lang==='zh'?'zh-Hans':lang;
    document.title=(lang==='zh'?'标签照片登记':lang==='ms'?'Pendaftaran Foto Label':'Label Photo Register')+' V2.4.22';
    document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n);});
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{el.placeholder=t(el.dataset.i18nPlaceholder);});
    document.querySelectorAll('[data-i18n-title]').forEach(el=>{el.title=t(el.dataset.i18nTitle);});
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el=>{el.setAttribute('aria-label',t(el.dataset.i18nAriaLabel));});
    document.querySelectorAll('[data-i18n-content]').forEach(el=>{el.setAttribute('content',t(el.dataset.i18nContent));});
    $('language-select').value=lang;
    refreshExportControls();
    if(typeof updateTemplateStatus==='function')updateTemplateStatus();
  }
  function setLanguage(next){if(!TRANSLATIONS[next])return;if(busy){$('language-select').value=lang;return;}readForm();lang=next;
    try{localStorage.setItem(LANG_KEY,lang);}catch(_){}
    applyLanguage();loadToForm();renderList();notice('');toast(t('languageChanged'));
  }
  function freshRecord() {
    const fields = {};
    FIELD_KEYS.forEach(k => { fields[k] = ''; });
    return { id: (self.crypto && self.crypto.randomUUID ? self.crypto.randomUUID() : `${Date.now()}-${Math.random()}`), fields, photos:[null,null,null], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(), ocrRaw:'', exportedAt:null, exportedVersion:null, pendingExportAt:null, pendingExportVersion:null };
  }
  function safeString(v) {return v === null || v === undefined ? '' : String(v);}
  function toast(text) { const el=$('toast'); el.textContent=text; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),4000); }
  function notice(text) {const el=$('notice');el.textContent=text;el.hidden=!text;}
  function setProgress(title,detail,pct=0) { $('progress-title').textContent=title; $('progress-detail').textContent=detail; $('progress-bar').style.width=`${Math.min(100,Math.max(0,pct))}%`; $('progress-overlay').hidden=false; }
  function hideProgress() {$('progress-overlay').hidden=true;}
  function setBusy(value) { busy=value; $('btn-save').disabled=value; $('btn-ocr').disabled=value; refreshExportControls(); }
  function photoUrl(blob) {if(!blob)return ''; let url=urlCache.get(blob);if(!url){url=URL.createObjectURL(blob);urlCache.set(blob,url);}return url;}

  function dbOpen(){return new Promise((resolve,reject)=>{
    if(!('indexedDB' in window))return reject(new Error(t('errNoIndexedDB')));
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(STORE))request.result.createObjectStore(STORE,{keyPath:'id'});};
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });}
  function dbRequest(mode,fn){return new Promise((resolve,reject)=>{
    if(!db)return reject(new Error(t('errDbUnavailable')));
    const trx=db.transaction(STORE,mode);const store=trx.objectStore(STORE);
    const req=fn(store);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    trx.onerror=()=>reject(trx.error);
  });}
  const getAll=()=>dbRequest('readonly',store=>store.getAll());
  const putRecord=r=>dbRequest('readwrite',store=>store.put(r));
  const removeRecord=id=>dbRequest('readwrite',store=>store.delete(id));
  // Existing IndexedDB store name/version is unchanged: old labels and photo Blobs remain intact.
  const isExported = r => Boolean(r.exportedAt && r.exportedVersion && r.exportedVersion === r.updatedAt);
  const isPending = r => Boolean(r.pendingExportAt && r.pendingExportVersion && r.pendingExportVersion === r.updatedAt && !isExported(r));
  function txBatch(mutator){return new Promise((resolve,reject)=>{
    if(!db)return reject(new Error(t('errDbUnavailable')));
    const tx=db.transaction(STORE,'readwrite');
    tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('Database transaction failed'));
    tx.onabort=()=>reject(tx.error||new Error('Database transaction aborted'));
    try{mutator(tx.objectStore(STORE));}catch(e){tx.abort();}
  });}
  async function registerPendingExport(snapshot){
    // A browser cannot verify a download has been saved: do NOT mark exported yet.
    const map=new Map(snapshot.map(v=>[v.id,v.updatedAt]));
    const rows=records.filter(r=>map.get(r.id)===r.updatedAt);
    await txBatch(store=>{for(const r of rows){store.put({...r,pendingExportAt:new Date().toISOString(),pendingExportVersion:r.updatedAt});}});
    await reload();toast(t('exportPendingToast'));
  }
  async function confirmExported(){
    if(busy)return;
    const pending=records.filter(r=>r.pendingExportAt && r.pendingExportVersion===r.updatedAt);
    if(!pending.length){toast(t('noPendingExport'));return;}
    if(!confirm(t('confirmMarkExported',{n:pending.length})))return;
    const date=new Date().toISOString();
    try{setBusy(true);await txBatch(store=>{for(const r of pending){store.put({...r,exportedAt:date,exportedVersion:r.updatedAt,pendingExportAt:null,pendingExportVersion:null});}});
      await reload();toast(t('markedExportedToast',{n:pending.length}));
    }catch(e){notice(t('errCleanup',{error:e.message}));}finally{setBusy(false);}
  }
  async function deleteExported(){
    if(busy)return;
    const targets=records.filter(isExported);
    if(!targets.length){toast(t('noExportedRecords'));return;}
    if(!confirm(t('confirmBulkDelete',{n:targets.length})))return;
    try{setBusy(true);await txBatch(store=>{for(const r of targets)store.delete(r.id);});
      if(targets.some(r=>r.id===draft.id))draft=freshRecord();
      await reload();loadToForm();notice('');toast(t('deletedExportedToast',{n:targets.length}));
    }catch(e){notice(t('errCleanup',{error:e.message}));}finally{setBusy(false);}
  }
  async function deleteExportedSingle(r){
    if(busy||!isExported(r))return;
    if(!confirm(t('confirmSingleExportedDelete',{label:r.fields.labelNo})))return;
    try{setBusy(true);await removeRecord(r.id);
      if(draft.id===r.id)draft=freshRecord();
      await reload();loadToForm();toast(t('exportedSingleDeleted'));
    }catch(e){notice(t('errCleanup',{error:e.message}));}finally{setBusy(false);}
  }
  function refreshExportControls(){
    const exported=records.filter(isExported).length;
    const pending=records.filter(isPending).length;
    const notExported=records.length-exported-pending;
    $('exported-count').textContent=t('exportedCount',{n:exported});
    $('pending-count').textContent=t('pendingExportCount',{n:pending});
    $('notexported-count').textContent=t('unexportedCount',{n:notExported});
    $('btn-mark-exported').textContent=t('markExportedButton',{n:pending});
    $('btn-delete-exported').textContent=t('deleteExportedButton',{n:exported});
    $('btn-mark-exported').disabled=!pending||busy;
    $('btn-delete-exported').disabled=!exported||busy;
  }
  async function reload(){records=(await getAll()).sort((a,b)=>safeString(b.updatedAt).localeCompare(safeString(a.updatedAt)));renderList();}

  function loadToForm(){FIELD_KEYS.forEach(k=>{form.elements.namedItem(k).value=safeString(draft.fields[k]);});$('ocr-raw').textContent=draft.ocrRaw||t('ocrNoText');$('ocr-status').textContent=draft.ocrRaw?t('ocrSaved'):t('ocrUploadInitial');renderPhotos();$('form-state').textContent=records.some(x=>x.id===draft.id)?t('formEditing'):t('formNew');$('btn-delete').hidden=!records.some(x=>x.id===draft.id);}
  function renderPhotos(){
    draft.photos.forEach((p,i)=>{
      const prev=$(`preview-${i}`); const name=$(`photo-name-${i}`); prev.replaceChildren();
      if(p&&p.blob){const img=document.createElement('img');img.src=photoUrl(p.blob);img.alt=[t('photoAltLabel'),t('photoAltMaterial'),t('photoAltOther')][i];prev.append(img);name.textContent=p.name||t('photoFallback',{n:i+1});}
      else {const icon=document.createElement('span');icon.className='photo-placeholder-icon';icon.textContent=i?'▧':'▦';const strong=document.createElement('b');strong.textContent=[t('photoLabel'),t('photoMaterial'),t('photoOptional')][i];const note=document.createElement('small');note.textContent=i===2?t('photoOptionalHelp'):(i===0?t('photoLabelHelp'):t('photoMaterialHelp'));prev.append(icon,strong,note);name.textContent=t('notSelected');}
      document.querySelector(`[data-photo-action="remove"][data-slot="${i}"]`).hidden=!p;
    });
    const n=draft.photos.filter(Boolean).length;
    $('photo-count').textContent=`${n} / 3 ${t('photoUnit')}`;
  }
  function renderList(){
    $('record-count').textContent=records.length;refreshExportControls();
    const search=$('search-records').value.trim().toLowerCase();
    const list=$('record-list');list.replaceChildren();
    const matched=records.filter(r=>['labelNo','lotNo','warehouseNo','location','partNo','description','spec'].some(k=>safeString(r.fields[k]).toLowerCase().includes(search)));
    if(!matched.length){const el=document.createElement('div');el.className='empty-side';el.textContent=search?t('searchNone'):t('noRecords');list.append(el);}
    matched.forEach(r=>{
      const item=document.createElement('button');item.type='button';item.className='record-item'+(r.id===draft.id?' active':'');item.addEventListener('click',()=>{readForm();draft={...r,fields:{...r.fields},photos:[...r.photos]};loadToForm();renderList();window.scrollTo({top:0,behavior:'smooth'});});
      const thumb=document.createElement('img');thumb.alt=t('previewAlt');if(r.photos[0]&&r.photos[0].blob)thumb.src=photoUrl(r.photos[0].blob);
      const meta=document.createElement('span');meta.className='record-meta';
      const strong=document.createElement('strong');strong.textContent=r.fields.labelNo||t('unnamedLabel');
      const lot=document.createElement('small');lot.textContent=`Lot: ${r.fields.lotNo||'—'} · Net: ${r.fields.netKg||'—'} KG`;
      const count=document.createElement('small');count.className='count';count.textContent=t('photosCount',{n:r.photos.filter(Boolean).length});
      const status=document.createElement('small');status.className='export-status '+(isExported(r)?'exported':isPending(r)?'pending':'unexported');
      status.textContent=t(isExported(r)?'exportedStatus':isPending(r)?'pendingExportStatus':'notExportedStatus');
      meta.append(strong,lot,count,status);item.append(thumb,meta);
      const wrapper=document.createElement('div');wrapper.className='record-list-row';wrapper.append(item);
      if(isExported(r)){
        const del=document.createElement('button');del.type='button';del.className='record-delete-button';
        del.setAttribute('aria-label',t('deleteExportedButton',{n:1})+' '+safeString(r.fields.labelNo));
        del.title=t('deleteExportedButton',{n:1});del.textContent='×';
        del.addEventListener('click',()=>deleteExportedSingle(r));wrapper.append(del);
      }
      list.append(wrapper);
    });
  }
  function readForm(){FIELD_KEYS.forEach(k=>{draft.fields[k]=form.elements.namedItem(k).value.trim();});}
  function newDraft(){draft=freshRecord();loadToForm();renderList();notice('');}

  async function imageToBitmap(blob){try{return await createImageBitmap(blob,{imageOrientation:'from-image'});}catch(_){return await new Promise((resolve,reject)=>{const i=new Image();const u=URL.createObjectURL(blob);i.onload=()=>{URL.revokeObjectURL(u);resolve(i);};i.onerror=()=>{URL.revokeObjectURL(u);reject(new Error(t('errReadPhoto')));};i.src=u;});}}
  // V2.4: field-by-field selection is an explicit fallback for damaged/faded labels.
  // Never silently apply these OCR guesses: the operator confirms/edit the result.
  let precisionImage=null, precisionField='description', precisionBox=null, precisionOrigin=null, precisionDragging=false;
  let precisionGuided=false; // V2.4.22: operator-approved Description then Spec, no cross-field heuristics
  const OCR_TEMPLATE_KEY='label-photo-register-ocr-template-v2421';
  function getAutoTemplate(){try{const v=JSON.parse(localStorage.getItem(OCR_TEMPLATE_KEY)||'null');return v&&v.version===1?v:null;}catch(_){return null;}}
  function updateTemplateStatus(){
    const template=getAutoTemplate();const n=['description','spec'].filter(k=>Array.isArray(template?.fields?.[k])).length;
    const state=$('template-status');if(state)state.textContent=t(n===2?'templateStatusReady':n===0?'templateStatusNone':'templateStatusPartial',{n});
    const reset=$('btn-template-reset');if(reset)reset.disabled=n===0;
  }
  function clearAutoTemplate(){if(!confirm(t('templateResetConfirm')))return;try{localStorage.removeItem(OCR_TEMPLATE_KEY);}catch(_){}updateTemplateStatus();toast(t('templateResetDone'));}
  function templateBoxForCurrentImage(){
    if(!precisionImage||!precisionBox)return null;
    const coords=precisionImageBox(),im=precisionImage;
    if(coords[2]-coords[0]<26||coords[3]-coords[1]<14)return null;
    const bounds=detectFixedLabel(im);
    const ref=bounds||{x:0,y:0,w:im.width,h:im.height};
    const a=[(coords[0]-ref.x)/ref.w,(coords[1]-ref.y)/ref.h,(coords[2]-ref.x)/ref.w,(coords[3]-ref.y)/ref.h];
    if(a.some(x=>!Number.isFinite(x)||x<-.03||x>1.03)||a[2]-a[0]<.015||a[3]-a[1]<.006)return null;
    // Keep an additional full-photo reference: if the next photo's label detector
    // misses the boundary, a visually comparable capture can still be aligned.
    const photoCoords=[coords[0]/im.width,coords[1]/im.height,coords[2]/im.width,coords[3]/im.height];
    return {coords:a.map(v=>Math.max(0,Math.min(1,v))),photoCoords,mode:bounds?'label':'photo',aspect:ref.w/ref.h,imageAspect:im.width/im.height,calibrationWidth:im.width,calibrationHeight:im.height};
  }
  function saveAutoTemplateArea(){
    const area=templateBoxForCurrentImage();if(!area){toast(t('templateNeedBox'));return;}
    const previous=getAutoTemplate()||{version:1,fields:{}};
    // A template must use one coordinate mode for both fields.
    if(Object.values(previous.fields).some(v=>v&&v.mode!==area.mode))previous.fields={};
    previous.fields[precisionField]=area;
    try{localStorage.setItem(OCR_TEMPLATE_KEY,JSON.stringify(previous));}catch(err){toast(String(err));return;}
    updateTemplateStatus();toast(t('templateAreaSaved',{field:precisionField==='description'?'Description':'Spec'}));
    if(precisionField==='description')precisionSetField('spec');else precisionClose();
  }
  const precisionCanvas=()=> $('precision-canvas');
  function precisionPoint(event){
    const el=precisionCanvas(),r=el.getBoundingClientRect();
    return [Math.max(0,Math.min(el.width,(event.clientX-r.left)*el.width/Math.max(1,r.width))),
      Math.max(0,Math.min(el.height,(event.clientY-r.top)*el.height/Math.max(1,r.height)))];
  }
  function drawPrecision(){
    if(!precisionImage)return;
    const c=precisionCanvas(),ctx=c.getContext('2d');
    ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(precisionImage,0,0,c.width,c.height);
    if(!precisionBox)return;
    const [x0,y0,x1,y1]=precisionBox;
    ctx.fillStyle='rgba(38,133,229,.18)';ctx.fillRect(x0,y0,x1-x0,y1-y0);
    ctx.strokeStyle='#00d4ef';ctx.lineWidth=3;ctx.setLineDash([9,5]);ctx.strokeRect(x0,y0,x1-x0,y1-y0);ctx.setLineDash([]);
  }
  function precisionSetField(next){
    if(!['description','spec'].includes(next))return;
    precisionField=next;precisionBox=null;drawPrecision();
    document.querySelectorAll('[data-precision-field]').forEach(b=>{
      const active=b.dataset.precisionField===next;b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',String(active));
    });
    $('precision-tip').textContent=t('precisionSelect');$('precision-read').disabled=true;
    $('precision-result').value='';$('precision-result').disabled=true;$('precision-use').disabled=true;
    $('precision-crop-preview').hidden=true;$('precision-alt').hidden=true;
    if(precisionGuided)$('precision-tip').textContent=guidedText(next==='description'?'first':'second');
  }
  async function precisionOpen(guided=false){
    precisionGuided=guided===true;
    if(busy)return;
    if(!draft.photos[0]?.blob){toast(t('precisionNeedPhoto'));return;}
    try{
      precisionImage=await imageToBitmap(draft.photos[0].blob);
      const c=precisionCanvas(),k=Math.min(1,760/Math.max(1,precisionImage.width));
      c.width=Math.max(1,Math.round(precisionImage.width*k));c.height=Math.max(1,Math.round(precisionImage.height*k));
      $('precision-overlay').hidden=false;document.body.style.overflow='hidden';
      precisionSetField('description');
      if(precisionGuided)$('precision-tip').textContent=guidedText('first');
    }catch(err){toast(t('precisionFail',{error:err.message}));}
  }
  function precisionClose(){
    $('precision-overlay').hidden=true;document.body.style.overflow='';
    precisionBox=null;precisionOrigin=null;precisionDragging=false;precisionGuided=false;
    if(precisionImage?.close)precisionImage.close();precisionImage=null;
  }
  function precisionImageBox(){
    if(!precisionBox||!precisionImage)return null;
    const scaleX=precisionImage.width/precisionCanvas().width,scaleY=precisionImage.height/precisionCanvas().height;
    return [precisionBox[0]*scaleX,precisionBox[1]*scaleY,precisionBox[2]*scaleX,precisionBox[3]*scaleY];
  }
  function guidedText(stage){
    const locale=(document.getElementById('language-select')?.value||'zh');
    const messages={
      zh:{first:'步骤 1/2：只框选 Description 的所有文字行；不要包括 Spec。',second:'步骤 2/2：只框选 Spec 的完整文字（包括换行）；核对后确认。',next:'Description 已填写。请继续框选 Spec。'},
      en:{first:'Step 1/2: Select ALL Description text lines only, excluding Spec.',second:'Step 2/2: Select the complete Spec including wrapped lines; review before applying.',next:'Description applied. Now select Spec.'},
      ms:{first:'Langkah 1/2: Pilih semua baris Description sahaja, bukan Spec.',second:'Langkah 2/2: Pilih semua teks Spec termasuk baris sambungan; semak dahulu.',next:'Description sudah diisi. Sila pilih Spec.'}
    };
    return (messages[locale]||messages.zh)[stage];
  }
  function precisionClean(text){
    const pieces=safeString(text).replace(/\r/g,'').split(/\n/).map(s=>s.replace(/^[ \t\|_]+|[ \t\|_]+$/g,'').replace(/^(?:Description|Depiction|Spec)\s*[:;.]*\s*/i,'').replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim()).filter(s=>s&& !/^[_\-|\s]{3,}$/.test(s));
    return pieces.reduce((out,s)=>out ? out+((out.endsWith('-')||(/\d[A-Za-z]$/.test(out)&&/^[a-z]\d/i.test(s)))?'':' ')+s:s,'').trim();
  }
  async function precisionRead(){
    if(!precisionImage||!precisionBox){toast(t('precisionNeedArea'));return;}
    const box=precisionImageBox();
    if(box[2]-box[0]<25||box[3]-box[1]<12){toast(t('precisionBadArea'));return;}
    const c=document.createElement('canvas');c.width=Math.max(1,Math.round(box[2]-box[0]));c.height=Math.max(1,Math.round(box[3]-box[1]));
    c.getContext('2d').drawImage(precisionImage,box[0],box[1],box[2]-box[0],box[3]-box[1],0,0,c.width,c.height);
    $('precision-crop-preview').src=c.toDataURL('image/jpeg',.9);$('precision-crop-preview').hidden=false;
    try{
      setBusy(true);$('precision-read').disabled=true;$('precision-use').disabled=true;
      setProgress(t('precisionTitle'),t('precisionRunning'),20);
      if(!window.Tesseract)throw new Error(t('ocrLibraryMissing'));
      if(!workerPromise)workerPromise=window.Tesseract.createWorker('eng',1);
      const worker=await workerPromise;
      const opts=[
        {canvas:contrastCrop(precisionImage,box).canvas,psm:'6'},
        {canvas:makeTextStrip(precisionImage,box,'soft'),psm:'6'}
      ];
      const reads=[];
      for(let i=0;i<opts.length;i++){
        await worker.setParameters({tessedit_pageseg_mode:opts[i].psm});
        const r=await worker.recognize(opts[i].canvas);
        const cleaned=precisionClean(r?.data?.text||'');
        reads.push({text:cleaned,confidence:r?.data?.confidence||0});
        setProgress(t('precisionTitle'),t('precisionRunning'),40+i*35);
      }
      await worker.setParameters({tessedit_pageseg_mode:'3'});
      const candidates=reads.filter(x=>x.text).sort((a,b)=>b.confidence-a.confidence);
      $('precision-result').value=candidates[0]?.text||'';
      $('precision-result').disabled=false;$('precision-use').disabled=false;
      const alt=candidates.find(x=>x.text!==candidates[0].text);
      $('precision-alt').hidden=!alt;
      if(alt)$('precision-alt-value').textContent=alt.text;
      $('precision-tip').textContent=candidates.length?t('precisionDone'):t('precisionNoResult');
    }catch(err){toast(t('precisionFail',{error:err.message}));$('precision-result').disabled=false;$('precision-use').disabled=false;}
    finally{hideProgress();setBusy(false);$('precision-read').disabled=false;}
  }
  function precisionApply(){
    const v=$('precision-result').value.trim();if(!v){toast(t('precisionMissingResult'));return;}
    readForm();draft.fields[precisionField]=v;form.elements.namedItem(precisionField).value=v;
    toast(t('precisionApplied',{field:precisionField==='description'?'Description':'Spec'}));
    // Operator-entered corrections are drafts until explicitly saved.
    if(precisionGuided&&precisionField==='description'){
      precisionSetField('spec');
      $('precision-tip').textContent=guidedText('next');
      return;
    }
    precisionClose();
  }
  function setupPrecision(){
    $('btn-precision').addEventListener('click',()=>precisionOpen(false));
    $('btn-guided-ocr').addEventListener('click',()=>precisionOpen(true));
    $('btn-template-calibrate').addEventListener('click',()=>precisionOpen(false));
    $('btn-template-reset').addEventListener('click',clearAutoTemplate);
    $('precision-save-template').addEventListener('click',saveAutoTemplateArea);
    updateTemplateStatus();
    $('precision-close').addEventListener('click',precisionClose);
    $('precision-overlay').addEventListener('click',e=>{if(e.target===$('precision-overlay'))precisionClose();});
    document.querySelectorAll('[data-precision-field]').forEach(b=>b.addEventListener('click',()=>precisionSetField(b.dataset.precisionField)));
    const c=precisionCanvas();
    c.addEventListener('pointerdown',e=>{
      if(!precisionImage)return;e.preventDefault();c.setPointerCapture(e.pointerId);
      precisionOrigin=precisionPoint(e);precisionBox=[...precisionOrigin,...precisionOrigin];precisionDragging=true;drawPrecision();
    });
    c.addEventListener('pointermove',e=>{
      if(!precisionDragging||!precisionOrigin)return;e.preventDefault();const p=precisionPoint(e);
      precisionBox=[Math.min(precisionOrigin[0],p[0]),Math.min(precisionOrigin[1],p[1]),Math.max(precisionOrigin[0],p[0]),Math.max(precisionOrigin[1],p[1])];drawPrecision();
    });
    const finish=e=>{
      if(!precisionDragging)return;e.preventDefault();precisionDragging=false;
      $('precision-read').disabled=!precisionBox||precisionBox[2]-precisionBox[0]<8||precisionBox[3]-precisionBox[1]<6;
      $('precision-result').value='';$('precision-result').disabled=true;$('precision-use').disabled=true;$('precision-alt').hidden=true;$('precision-crop-preview').hidden=true;
    };
    c.addEventListener('pointerup',finish);c.addEventListener('pointercancel',finish);
    $('precision-read').addEventListener('click',precisionRead);
    $('precision-use').addEventListener('click',precisionApply);
    $('precision-alt-value').addEventListener('click',()=>{$('precision-result').value=$('precision-alt-value').textContent;});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('precision-overlay').hidden)precisionClose();});
  }

  async function resizePhoto(file,slot){
    const source=await imageToBitmap(file);
    try{
      const max=slot===0?2300:1700;
      const scale=Math.min(1,max/Math.max(source.width,source.height));
      const w=Math.max(1,Math.round(source.width*scale)),h=Math.max(1,Math.round(source.height*scale));
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(source,0,0,w,h);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',slot===0?.91:.85));
      if(!blob)throw new Error(t('errCompressPhoto'));
      return {name:(file.name||`photo-${slot+1}`).replace(/\.[^.]+$/,'')+'.jpg',blob,originalName:file.name||'',takenAt:new Date().toISOString()};
    }finally{if(source.close)source.close();}
  }

  async function setPhoto(slot,file){
    if(busy){toast(t('busyPhoto'));return;}
    if(!file || !file.type.startsWith('image/')){toast(t('chooseImage'));return;}
    if(file.size>35*1024*1024){toast(t('imageTooBig'));return;}
    readForm();
    try{
      setBusy(true);setProgress(t('loadingPhoto'),t('photoNumberFile',{n:slot+1,file:file.name}),15);
      const normalized=await resizePhoto(file,slot);draft.photos[slot]=normalized;renderPhotos();setBusy(false);hideProgress();
      toast(t('addedPhoto',{n:slot+1}));
      if(slot===0)await recognizeLabel(false);
    }catch(error){setBusy(false);hideProgress();notice(t('photoFail',{error:error.message}));}
  }
  function getRegex(text,reList){for(const re of reList){const match=text.match(re);if(match&&match[1])return match[1].trim();}return '';}
  function cleanLot(str){
    // Lots are identifiers, not numbers: FSL1809-2 and 50077-2606-02 must retain letters, dashes and leading zeroes.
    return safeString(str).toUpperCase().replace(/§/g,'5').replace(/[‐‑–—]/g,'-').replace(/\s*[-]\s*/g,'-')
      .replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g,'').replace(/[^A-Z0-9-]/g,'');
  }
  function validLot(value){
    const s=cleanLot(value);
    return s.length>=5 && s.length<=32 && /\d/.test(s) && !/--/.test(s)
      && !/^(?:SOURCE|PART|LABEL|CONTAINER|GROSS|DATE|NET|WEIGHER)/i.test(s)
      && /^(?:[A-Z]{1,7}\d{3,}|\d{4,})(?:-[A-Z0-9]{1,10}){0,3}$/.test(s);
  }
  function lotFromRaw(text){
    const lines=safeString(text).replace(/[‐‑–—]/g,'-').split(/\r?\n/).map(s=>s.trim().replace(/§/g,'5'));
    const idx=lines.findIndex(l=>/\bLOT\s*(?:NO\.?|N0\.?)?/i.test(l));
    if(idx<0)return '';
    const match=lines[idx].match(/\bLOT\s*(?:NO\.?|N0\.?)?\s*[:;.,-]*\s*([A-Z0-9]{4,22}(?:\s*-\s*[A-Z0-9]{1,10}){0,3})/i);
    if(match&&validLot(match[1]))return cleanLot(match[1]);
    // On skewed labels Tesseract can print the lot value on the row BEFORE the caption.
    const prev=lines.slice(Math.max(0,idx-2),idx).join(' ');
    const candidates=prev.match(/(?:[A-Z]{1,6}\d{3,}|\d{4,})(?:-\w{1,10})+/gi)||[];
    return cleanLot(candidates.find(validLot)||'');
  }
  function sanitizeDetail(line){
    return safeString(line).replace(/[\u2018\u2019\u201c\u201d]/g,'').replace(/[|_]+\s*$/g,'')
      .replace(/\s+/g,' ').replace(/^\s*(?:pn|pp|on|\*|[#:;=]+)\s+(?=[A-Za-z])/i,'')
      .replace(/Cu[Il|]Ni/gi,'Cu/Ni').replace(/\bw\s*\/\s*au\b/gi,'w/Au')
      .replace(/\s+\)/g,')').replace(/\(\s+/g,'(')
      .replace(/^[^A-Za-z0-9(]+|[^A-Za-z0-9)]+$/g,'').trim();
  }
  function isFieldHeader(line){return /\b(?:Part\s*(?:No)?|Gross|Container|Net|Date|Weigher|Check|Source|Label|Lot\s*(?:No)?|Tax\s*Type|Code)\b/i.test(line);}
  function ocrParse(raw){
    const text=safeString(raw).replace(/\r/g,'').replace(/\u00a0/g,' ').replace(/[‐‑–—]/g,'-');
    const lines=text.split('\n').map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean);
    const out={};
    out.labelNo=getRegex(text,[/\bLABE[L1I]\s*[:;.\-]?\s*(\d{4,12})\b/i,/\bLABEL\s*(?:NO\.?)?\s*[:;.\-]?\s*(\d{4,12})/i]);
    // Prefer the value printed beside LOT No.; do not join a numeric lot fragment with Source or Part No.
    out.lotNo=lotFromRaw(text);
    out.partNo=getRegex(text,[/\bPART\s*(?:NO\.?)?\s*[:;.\-]?\s*(\d{9,18})\b/i,/\bPART\s*(?:NO\.?)?\s*[:;.\-]?\s*([\d\s]{10,22})/i]).replace(/\s/g,'');
    out.netKg=getRegex(text,[/\bNET\s*[:;.\-]?\s*(\d{1,8}(?:[.,]\d{1,4})?)\s*(?:K[GC]S?)?/i]).replace(',','.');
    out.containerKg=getRegex(text,[/\bCONTAINER\s*[:;.\-]?\s*(\d{1,8}(?:[.,]\d{1,4})?)\s*(?:K[GC]S?)?/i]).replace(',','.');
    out.grossKg=getRegex(text,[/\bGROSS\s*[:;.\-]?\s*(\d{1,8}(?:[.,]\d{1,4})?)\s*(?:K[GC]S?)?/i]).replace(',','.');
    out.date=getRegex(text,[/\bDATE\s*[:;.\-]?\s*((?:19|20)\d{2}[\/\-.]\d{1,2}[\/\-.]\d{1,2})/i]).replace(/[-.]/g,'/');
    out.weigher=getRegex(text,[/\bWEIGHER\s*[:;.\-]?\s*([A-Z0-9]{4,12})\b/i]);
    out.checker=getRegex(text,[/\bCHECK\s*[:;.\-]?\s*([A-Z0-9]{4,12})\b/i]);
    out.taxCode=getRegex(text,[/\bCODE\s*[:;.\-]?\s*(\d{1,4})\b/i]);
    const sourceLine=lines.find(l=>/\bSource\b/i.test(l));
    if(sourceLine){
      const v=sourceLine.replace(/^.*?\bSource\b\s*[:;.]?\s*/i,'').trim();
      const match=v.match(/\b[A-Z0-9]{2,16}\b/i);
      if(match)out.source=match[0];
    }
    // Look for text on the caption row. The secondary region scan below rescues
    // descriptions/specifications where whole-photo OCR does not see captions.
    const descIdx=lines.findIndex(l=>/\bDescription\b/i.test(l));
    const specIdx=lines.findIndex(l=>/\bSpec\b/i.test(l));
    if(descIdx>=0){
      const group=[];
      const after=lines[descIdx].replace(/^.*?\bDescription\b\s*[:;.\-]?\s*/i,'').trim();
      if(after&&!isFieldHeader(after))group.push(sanitizeDetail(after));
      if(specIdx>descIdx){
        for(let i=descIdx+1;i<specIdx;i++){
          if(isFieldHeader(lines[i]))break;
          const v=sanitizeDetail(lines[i]);if(v.length>=3)group.push(v);
        }
      }
      if(group.length)out.description=group.join(' ');
    }
    if(specIdx>=0){
      const group=[];
      const after=lines[specIdx].replace(/^.*?\bSpec\b\s*[:;.\-]?\s*/i,'').trim();
      if(after&&!isFieldHeader(after))group.push(sanitizeDetail(after));
      for(let i=specIdx+1;i<Math.min(lines.length,specIdx+4);i++){
        if(isFieldHeader(lines[i])||/\bDescription\b/i.test(lines[i]))break;
        const v=sanitizeDetail(lines[i]);if(v.length>=3)group.push(v);
      }
      if(group.length)out.spec=group.join(' ');
    }
    if(!out.spec && /\bMixed\b/i.test(text) && specIdx>=0)out.spec='Mixed';
    if(!out.labelNo){const l=lines.slice(0,9).join(' ').match(/\b(0\d{5,8})\b/);if(l)out.labelNo=l[1];}
    return out;
  }
  // V1.6: Use detected text geometry rather than photo-wide, fixed percentages.
  // The printed headings and the handwritten/typed values are not baseline-aligned:
  // Description values are *above* the caption; Spec can wrap onto a second row.
  function wordsFromTSV(tsv){
    return safeString(tsv).split(/\r?\n/).slice(1).map(line=>{
      const v=line.split('\t');
      if(v.length<12||v[0]!=='5')return null;
      return {text:v.slice(11).join('\t').trim(),x:Number(v[6]),y:Number(v[7]),w:Number(v[8]),h:Number(v[9]),conf:Number(v[10])};
    }).filter(v=>v&&v.text&&[v.x,v.y,v.w,v.h].every(Number.isFinite));
  }
  function labelGeometry(tsv,w,h){
    const words=wordsFromTSV(tsv);
    const low=s=>s.toLowerCase().replace(/[^a-z]/g,'');
    const desc=words.find(t=>t.x<.36*w&&t.y>.19*h&&t.y<.47*h&&/^desc(?:rip|rn|n|r|ri|)[a-z]*tion$|^description$/.test(low(t.text)))
      ||words.find(t=>t.x<.36*w&&t.y>.20*h&&t.y<.47*h&&low(t.text).startsWith('desc'));
    const part=words.find(t=>t.x>.21*w&&t.x<.49*w&&t.y>.35*h&&t.y<.65*h&&/^part$/.test(low(t.text)));
    const spec=words.find(t=>t.x<.30*w&&t.y>.30*h&&t.y<.57*h&&/^spec$/.test(low(t.text)));
    const dy=desc?.y??h*.290;
    let py=part?.y??h*.455;
    // Ignore anchors clearly out of order (misread caption elsewhere on the page).
    if(py-dy<h*.10||py-dy>h*.27)py=dy+h*.165;
    const gap=py-dy;
    let specY=spec?.y??(dy+gap*.48);
    if(specY<dy+gap*.34||specY>dy+gap*.70)specY=dy+gap*.48;
    // Use Part No. left edge as the most stable value-column boundary.
    // This prevents OCR from ingesting the printed English captions.
    const textX=Math.max(w*.23,Math.min(w*.32,part?part.x-4:(desc?desc.x+desc.w+1:w*.266)));
    return {descY:dy,specY,partY:py,gap,x0:textX,x1:Math.min(w*.88,textX+w*.61),located:!!(desc&&part)};
  }
  function cleanLine(s){
    return safeString(s).replace(/[\u2018\u2019\u201c\u201d]/g,'').replace(/\s+/g,' ').trim()
      .replace(/^(?:Description|Descnption|ption|Spec|Part\s*No\.?)\s*[:;.®]?\s*/i,'')
      .replace(/\s*[|_:]+\s*$/g,'').replace(/^[^A-Za-z0-9(]+/g,'').trim();
  }
  function cleanDetail(raw,kind){
    if(/^\s*(?:ption|Descnption|FINN\s+Ne)\b/i.test(safeString(raw)))return '';
    const rows=safeString(raw).split(/\r?\n/).map(cleanLine).filter(Boolean)
      .filter(s=>!(/^(?:Description|Descnption|Spec|Part\s*(?:No)?|Gross|Container|Net|Date|Weigher|Check|Source)\b/i.test(s)))
      .filter(s=>/[a-z]{2}/i.test(s)||/\bMixed\b/i.test(s));
    if(!rows.length)return '';
    let value=rows.reduce((s,v)=>s?(s.endsWith('-')?s+v:s+' '+v):v,'').trim();
    value=value.replace(/\s*\(CAT\s*/gi,' (CAT ').replace(/\s+\)/g,')')
      .replace(/(\bw\/Au)\s+(?:A\s*[iIl1]|[S|_])\s*$/i,'$1')
      .replace(/\s+(?:[|_]+|A\s+[il1])\s*$/i,'').trim();
    // A stray trailing glyph often accompanies the final slash-form metal name.
    value=value.replace(/(\bw\/Au)\s+(?:A\s*[iIl1]|[|_]+)$/i,'$1');
    if(kind==='spec'&&/\bPart\s*(?:No\.)?\s*\d{7,}/i.test(value))return '';
    if(/\b(?:Part\s*No|Gross|Container|NET\s*Weight)\b/i.test(value))return '';
    if(value.length<3||/^(?:Mixed\W*)?\d{8,}$/.test(value))return '';
    return value;
  }
  // V2.0 OCR: first detect the physical underline rules of printed TMC labels.
  // Each text row is cropped *between* lines, not by a fixed page percentage.
  // Separating rows before OCR prevents Spec from spilling into Description.
  function findRuledLines(image){
    const w=image.width,h=image.height;
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,w,h);
    const x0=Math.round(w*.42),x1=Math.round(w*.70),y0=Math.round(h*.19),y1=Math.round(h*.55);
    const {data}=ctx.getImageData(x0,y0,x1-x0,y1-y0);
    const rw=x1-x0, rows=[];
    for(let yy=0;yy<y1-y0;yy++){
      let dark=0,run=0,longest=0;
      for(let xx=0;xx<rw;xx++){
        const i=(yy*rw+xx)*4;
        const lum=.299*data[i]+.587*data[i+1]+.114*data[i+2];
        if(lum<165){dark++;run++;longest=Math.max(longest,run);}
        else run=0;
      }
      const fraction=dark/rw;
      // Long continuous dark run distinguishes a printed rule from bold words.
      if(fraction>.59&&longest>rw*.46)rows.push({y:yy+y0,fraction});
    }
    const clusters=[];
    for(const row of rows){
      let c=clusters[clusters.length-1];
      if(!c||row.y-c.end>4){c={start:row.y,end:row.y,peak:row};clusters.push(c);}
      else{c.end=row.y;if(row.fraction>c.peak.fraction)c.peak=row;}
    }
    const lines=clusters.map(c=>c.peak.y);
    // A rotated/occluded label may not have detectable straight rules.
    // In that case use the older geometry-based OCR rather than guessing bands.
    return lines.length>=5?{lines,ctx}:null;
  }
  function rowInkFraction(ctx,x0,x1,y0,y1){
    const sx=Math.max(0,Math.round(x0)),sy=Math.max(0,Math.round(y0));
    const sw=Math.max(4,Math.min(ctx.canvas.width-sx,Math.round(x1-x0)));
    const sh=Math.max(4,Math.min(ctx.canvas.height-sy,Math.round(y1-y0)));
    if(sw<=0||sh<=0)return 0;
    const {data}=ctx.getImageData(sx,sy,sw,sh);
    let dark=0, sampled=0;
    for(let yy=0;yy<sh;yy+=3)for(let xx=0;xx<sw;xx+=3){
      const i=(yy*sw+xx)*4;
      if(.299*data[i]+.587*data[i+1]+.114*data[i+2]<145)dark++;
      sampled++;
    }
    return dark/Math.max(1,sampled);
  }
  function findTextBands(image,g){
    const rules=findRuledLines(image);
    if(!rules)return null;
    const {lines,ctx}=rules,w=image.width,h=image.height;
    const spacing=lines.slice(1).map((v,i)=>v-lines[i]).filter(v=>v>h*.018&&v<h*.085).sort((a,b)=>a-b);
    const step=spacing[Math.floor(spacing.length/2)]||h*.032;
    if(step<24||step>h*.09)return null;
    const x0=Math.max(Math.round(w*.24),Math.round(g.x0));
    const x1=Math.min(Math.round(w*.80),Math.round(g.x1+20));
    const bands=[];
    for(let i=0;i<lines.length-1;i++){
      const start=lines[i],end=lines[i+1],dh=end-start;
      if(dh<step*.65||dh>step*1.75)continue;
      const center=(start+end)/2;
      const ink=rowInkFraction(ctx,x0,x1,start+Math.min(12,dh*.25),end-Math.min(10,dh*.23));
      bands.push({start,end,center,ink,nonempty:ink>.032});
    }
    const texts=bands.filter(b=>b.nonempty&&b.center>=g.descY-step*.35&&b.center<g.partY-step*.22);
    if(texts.length<2)return null;
    const descStart=texts.reduce((best,cur)=>Math.abs(cur.center-g.descY)<Math.abs(best.center-g.descY)?cur:best);
    const specTarget=g.specY-step*.78;
    // Spec's caption is frequently printed one row BELOW the first Spec value.
    const possible=texts.filter(b=>b.center>=descStart.center+step*.72&&b.center<g.partY-step*.28);
    if(!possible.length)return null;
    const specStart=possible.reduce((best,cur)=>Math.abs(cur.center-specTarget)<Math.abs(best.center-specTarget)?cur:best);
    if(specStart.center<=descStart.center)return null;
    const description=texts.filter(b=>b.center>=descStart.center-step*.12&&b.center<specStart.center-step*.40).slice(0,3);
    const specification=texts.filter(b=>b.center>=specStart.center-step*.12&&b.center<=g.specY+step*.84).slice(0,3);
    if(!description.length||!specification.length)return null;
    return {description,specification,spacing:step,x0,x1,lines};
  }
  // Adaptive local black/white preprocessing retains faded text (e.g. "Therm",
  // "without PM") despite uneven illumination; global contrast clips these glyphs.
  function makeTextStrip(image,box,mode='adaptive'){
    const [xx0,yy0,xx1,yy1]=box;
    const sx=Math.max(0,Math.floor(xx0)),sy=Math.max(0,Math.floor(yy0));
    const sw=Math.max(2,Math.min(image.width-sx,Math.ceil(xx1-xx0)));
    const sh=Math.max(2,Math.min(image.height-sy,Math.ceil(yy1-yy0)));
    const scale=Math.max(2.2,Math.min(3.4,1800/sw));
    const pad=20;
    const width=Math.round(sw*scale)+pad*2,height=Math.round(sh*scale)+pad*2;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    ctx.drawImage(image,sx,sy,sw,sh,pad,pad,width-2*pad,height-2*pad);
    const pix=ctx.getImageData(0,0,width,height),bytes=pix.data, gray=new Uint8Array(width*height);
    for(let i=0;i<gray.length;i++){
      const z=i*4;gray[i]=.299*bytes[z]+.587*bytes[z+1]+.114*bytes[z+2];
    }
    // Integral image: constant-time neighborhood average per output pixel.
    const stride=width+1,integral=new Float64Array(stride*(height+1));
    for(let y=0;y<height;y++){
      let rowSum=0;
      for(let x=0;x<width;x++){
        rowSum+=gray[y*width+x];
        integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+rowSum;
      }
    }
    const radius=mode==='adaptive'?41:27, offset=mode==='adaptive'?10:6;
    for(let y=0;y<height;y++){
      const ya=Math.max(0,y-radius),yb=Math.min(height,y+radius+1);
      for(let x=0;x<width;x++){
        const xa=Math.max(0,x-radius),xb=Math.min(width,x+radius+1);
        const sum=integral[yb*stride+xb]-integral[ya*stride+xb]-integral[yb*stride+xa]+integral[ya*stride+xa];
        const mean=sum/((xb-xa)*(yb-ya));
        const v=gray[y*width+x]<mean-offset?0:255;
        const z=(y*width+x)*4;bytes[z]=bytes[z+1]=bytes[z+2]=v;
      }
    }
    ctx.putImageData(pix,0,0);return canvas;
  }
  function detailQuality(text,confidence){
    const s=cleanDetail(text,'spec');
    if(!s)return -1e3;
    let score=Number.isFinite(confidence)?confidence:45;
    if(/[a-z]{3}/i.test(s))score+=9;
    if(/[®©¤�]/.test(s))score-=25;
    if(/\b(?:Description|Spec|Part\s*No|Gross|Container|Weigher|Check)\b/i.test(s))score-=40;
    if(/[|]{2,}|[_]{2,}/.test(s))score-=20;
    if(s.length<3)score-=20;
    return score;
  }
  async function readDetailStrip(worker,image,box,kind){
    await worker.setParameters({tessedit_pageseg_mode:'7'});
    const first=await worker.recognize(makeTextStrip(image,box,'adaptive'));
    let best={text:cleanDetail(first?.data?.text||'',kind),confidence:first?.data?.confidence??0};
    let score=detailQuality(best.text,best.confidence);
    if(score<78){
      const next=await worker.recognize(makeTextStrip(image,box,'soft'));
      const candidate={text:cleanDetail(next?.data?.text||'',kind),confidence:next?.data?.confidence??0};
      const nextScore=detailQuality(candidate.text,candidate.confidence);
      if(nextScore>score){best=candidate;score=nextScore;}
    }
    return {...best,score};
  }
  async function scanTextStrip(worker,image,box,{psm='7'}={}){
    await worker.setParameters({tessedit_pageseg_mode:psm});
    const r=await worker.recognize(makeTextStrip(image,box));
    return {text:r?.data?.text||'',confidence:r?.data?.confidence??0};
  }
  function mergeRecognizedLines(rows){
    return rows.filter(Boolean).reduce((out,s)=>out?(out.endsWith('-')?out+s:out+' '+s):s,'').trim();
  }
  async function scanDetailRegion(worker,photoBlob,tsv){
    const image=await imageToBitmap(photoBlob);
    try{
      const g=labelGeometry(tsv,image.width,image.height);
      const bands=findTextBands(image,g);
      if(bands){
        const results={description:[],spec:[]},failures={description:0,spec:0},raw=[];
        for(const [field,selection] of [['description',bands.description],['spec',bands.specification]]){
          for(let i=0;i<selection.length;i++){
            const row=selection[i];
            const box=[bands.x0,row.start+5,bands.x1,row.end-5];
            const candidate=await readDetailStrip(worker,image,box,field);
            raw.push(`[${field} row ${i+1}, y=${row.start}-${row.end}, confidence=${Math.round(candidate.confidence)}] ${candidate.text}`);
            // Low-confidence or polluted OCR must NOT silently become company data.
            if(candidate.score>=70&&candidate.text.length>=3)results[field].push(candidate.text);
            else failures[field]++;
          }
        }
        const description=failures.description?'':mergeRecognizedLines(results.description);
        const spec=failures.spec?'':mergeRecognizedLines(results.spec);
        return {parsed:{description,spec},raw:`[Ruled-line OCR] ${JSON.stringify({desc:g.descY,spec:g.specY,part:g.partY,spacing:bands.spacing})}\n${raw.join('\n')}`,geometry:g};
      }
      // Fallback for oblique, strongly skewed or non-ruled labels.
      const gap=g.gap,x0=g.x0,x1=g.x1;
      const desc=await scanTextStrip(worker,image,[x0,g.descY-gap*.18,x1,g.specY-gap*.18],{psm:'6'});
      const spec1=await scanTextStrip(worker,image,[x0,g.specY-gap*.21,x1,g.specY+gap*.015]);
      const spec2=await scanTextStrip(worker,image,[x0,g.specY-gap*.015,x1,g.specY+gap*.25]);
      let description=cleanDetail(desc.text,'description');
      let s1=cleanDetail(spec1.text,'spec'),s2=cleanDetail(spec2.text,'spec');
      if(s1&&s2&&(s1===s2||s1.includes(s2)))s2='';
      if(s1&&s2&&s2.includes(s1))s1='';
      const spec=mergeRecognizedLines([s1,s2]);
      if(detailQuality(description,desc.confidence)<65)description='';
      if(detailQuality(spec,Math.min(spec1.confidence,spec2.confidence))<65)return {parsed:{description,spec:''},raw:`[Fallback OCR]\n${desc.text}\n${spec1.text}\n${spec2.text}`,geometry:g};
      return {parsed:{description,spec},raw:`[Fallback OCR]\n${desc.text}\n${spec1.text}\n${spec2.text}`,geometry:g};
    }finally{
      await worker.setParameters({tessedit_pageseg_mode:'3'}).catch(()=>{});
      if(image.close)image.close();
    }
  }
  // V2.0: Read each field in its own neighborhood. On dusty labels the printed
  // horizontal rules may be nearly invisible, so relying only on rule detection
  // can drop the entire Description / Spec / Net region.
  function nearbyAnchor(tsv,image){
    const words=wordsFromTSV(tsv),h=image.height,w=image.width;
    const part=words.find(v=>v.x>.22*w&&v.x<.50*w&&v.y>.37*h&&v.y<.65*h&&/^part(?:no)?\.?$/i.test(v.text.replace(/[^A-Za-z]/g,'')));
    if(part)return part.y;
    const net=words.find(v=>v.x>.23*w&&v.x<.5*w&&v.y>.48*h&&v.y<.74*h&&/^net$/i.test(v.text.replace(/[^A-Za-z]/g,'')));
    if(net)return net.y-h*.093;
    const gross=words.find(v=>v.x>.23*w&&v.x<.5*w&&v.y>.45*h&&v.y<.7*h&&/^gross$/i.test(v.text.replace(/[^A-Za-z]/g,'')));
    if(gross)return gross.y-h*.035;
    return h*.470; // Fallback only for visibly similar printed label layouts.
  }
  function contrastCrop(image,rect){
    const [x0,y0,x1,y1]=rect,w=image.width,h=image.height;
    const sx=Math.max(0,Math.round(x0)),sy=Math.max(0,Math.round(y0));
    const sw=Math.max(8,Math.min(w-sx,Math.round(x1-x0))),sh=Math.max(8,Math.min(h-sy,Math.round(y1-y0)));
    const scale=Math.min(3,Math.max(2,1800/sw)),pad=16;
    const canvas=document.createElement('canvas');canvas.width=Math.round(sw*scale)+pad*2;canvas.height=Math.round(sh*scale)+pad*2;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,sx,sy,sw,sh,pad,pad,Math.round(sw*scale),Math.round(sh*scale));
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),d=pixels.data,hist=new Uint32Array(256);
    const gray=new Uint8Array(d.length/4);
    for(let i=0;i<gray.length;i++){
      const k=i*4,g=Math.round(.299*d[k]+.587*d[k+1]+.114*d[k+2]);gray[i]=g;hist[g]++;
    }
    let sum=0,lo=0,hi=255;const total=gray.length;
    for(let i=0;i<256;i++){sum+=hist[i];if(sum>=total*.012){lo=i;break;}}
    sum=0;for(let i=255;i>=0;i--){sum+=hist[i];if(sum>=total*.012){hi=i;break;}}
    const range=Math.max(55,hi-lo);
    for(let i=0;i<gray.length;i++){
      const v=Math.max(0,Math.min(255,Math.round((gray[i]-lo)*255/range)));
      const k=i*4;d[k]=d[k+1]=d[k+2]=v;
    }
    ctx.putImageData(pixels,0,0);
    return {canvas,sx,sy,scale,pad};
  }
  function tsvTextRows(tsv,crop){
    const groups=new Map();
    const lines=safeString(tsv).split(/\r?\n/).slice(1);
    for(const line of lines){
      const v=line.split('\t');if(v.length<12||v[0]!=='5')continue;
      const word=v.slice(11).join('\t').trim();if(!word)continue;
      const x=Number(v[6]),y=Number(v[7]),hh=Number(v[9]),cf=Number(v[10]);
      if(![x,y,hh,cf].every(Number.isFinite))continue;
      const key=v[2]+'-'+v[3]+'-'+v[4];
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push({word,x,y,hh,cf});
    }
    return [...groups.values()].map(words=>{
      words.sort((a,b)=>a.x-b.x);
      const top=Math.min(...words.map(v=>v.y)),bot=Math.max(...words.map(v=>v.y+v.hh));
      const confidence=words.reduce((z,v)=>z+v.cf,0)/words.length;
      return {text:words.map(v=>v.word).join(' '),cy:crop.sy+((top+bot)/2-crop.pad)/crop.scale,confidence};
    }).sort((a,b)=>a.cy-b.cy);
  }
  function cleanFocusedText(text){
    let result=safeString(text).replace(/[“”‘’]/g,"'").replace(/\s+/g,' ').trim();
    // The tail of a wrapped chemical formula sometimes picks up underline noise.
    if(/^[a-z]\d[^ ]*\)/i.test(result))result=result.replace(/^(\S*\)).*$/,'$1');
    if(/^.{0,4}S-[A-Za-z]{2}/.test(result))result=result.slice(result.search(/S-[A-Za-z]{2}/));
    return result
      .replace(/^(?:Description|Depiction|Spec)\s*[:;.]?\s*/i,'')
      .replace(/^[^A-Za-z0-9$]+|[|_"'\s]+$/g,'').trim();
  }
  function acceptedFocusRow(row){
    const s=cleanFocusedText(row.text);
    if(s.length<3||row.confidence<27)return false;
    if(/(?:part\s*no|gross|container|weigher|check|source|lot\s*no|label)/i.test(s))return false;
    if(/^\d{7,}$/.test(s))return false;
    if(!/[A-Za-z]{2}/.test(s))return false;
    return true;
  }
  async function focusOCR(worker,image,rect,psm='6'){
    const crop=contrastCrop(image,rect);
    await worker.setParameters({tessedit_pageseg_mode:psm});
    const r=await worker.recognize(crop.canvas,{}, {text:true,tsv:true});
    return {text:safeString(r?.data?.text),confidence:r?.data?.confidence??0,rows:tsvTextRows(r?.data?.tsv||'',crop)};
  }
  function focusLot(text){
    const tokens=safeString(text).toUpperCase().replace(/[‐‑–—]/g,'-')
      .match(/(?:[A-Z]{1,7}\d{3,}|\d{4,})(?:\s*-\s*[A-Z0-9]{1,10}){0,3}/g)||[];
    return cleanLot(tokens.find(validLot)||'');
  }
  function focusedWeight(raw){
    const m=safeString(raw).replace(/,/g,'.').match(/\b(\d{1,7}[.]\d{2,3})\b/);
    if(!m)return '';
    const n=Number(m[1]);return Number.isFinite(n)&&n>=0&&n<1e7?n.toFixed(3):'';
  }
  async function recognizePriorityFields(worker,photoBlob,tsv,main){
    const image=await imageToBitmap(photoBlob),h=image.height,w=image.width;
    try{
      const partY=nearbyAnchor(tsv,image),splitY=partY-h*.121;
      // The printed content between 0.19h and 0.06h ABOVE Part No. is the
      // complete description followed by the specification, including wrapped lines.
      const roi=await focusOCR(worker,image,[w*.265,partY-h*.183,w*.788,partY-h*.057],'6');
      let rows=roi.rows.filter(acceptedFocusRow);
      // Some engines omit TSV when all text is very faint; retain text fallback.
      if(!rows.length&&roi.text.trim()){
        const lines=roi.text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
        rows=lines.map((text,i)=>({text,cy:partY-h*.17+i*h*.034,confidence:Math.max(30,roi.confidence)})).filter(acceptedFocusRow);
      }
      const descRows=rows.filter(r=>r.cy<splitY),specRows=rows.filter(r=>r.cy>=splitY);
      const cleaned=arr=>arr.map(r=>cleanFocusedText(r.text)).filter(Boolean);
      const descPieces=cleaned(descRows);
      let description='';
      for(const piece of descPieces){
        const continuous=description && (description.endsWith('-') || (/[0-9][A-Za-z]$/.test(description)&&/^[a-z]\d/i.test(piece)));
        description+=description?(continuous?'':' ')+piece:piece;
      }
      description=description.replace(/\s+([),])/g,'$1').replace(/([-/])\s+([A-Za-z0-9])/g,'$1$2');
      const spec=cleaned(specRows).join(' ').replace(/\s+([),])/g,'$1');
      // Read the actual LOT value independently; Source must never be joined to it.
      const lotScan=await focusOCR(worker,image,[w*.395,partY-h*.244,w*.79,partY-h*.213],'7');
      const focusedLot=focusLot(lotScan.text);
      const existingLot=main.lotNo||'';
      // Trust a focused alphanumeric lot to rescue a malformed numeric guess,
      // but never downgrade a complete whole-page value to a truncated crop.
      const lot=focusedLot&&(!validLot(existingLot)||(/[A-Z]/.test(focusedLot)&&!/[A-Z]/.test(existingLot))||focusedLot.startsWith(existingLot+'-'))
        ? focusedLot : (existingLot||focusedLot);
      // A low-contrast NET value might be missing from full-page OCR.
      let netKg=main.netKg||'';
      let netText='';
      if(!netKg){
        const weightScan=await focusOCR(worker,image,[w*.49,partY+h*.077,w*.72,partY+h*.11],'7');
        netText=weightScan.text;netKg=focusedWeight(weightScan.text);
      }
      // Never auto-fill an obviously polluted value; allow manual correction.
      const safeDesc=description.length>=4&&description.length<=250&&!/\b(?:LOT|Part No|NET)\b/i.test(description)?description:'';
      const specPolluted=/(?:\d[!|]\s+[a-z]{1,3}\b|[©®]|\bwithou[!'|]\b)/i.test(spec);
      const safeSpec=spec.length>=3&&spec.length<=250&&!specPolluted&&!/\b(?:LOT|Part No|NET)\b/i.test(spec)?spec:'';
      return {parsed:{lotNo:lot||main.lotNo||'',description:safeDesc,spec:safeSpec,netKg},raw:'[Field-specific OCR] '+
        `partY=${Math.round(partY)}, splitY=${Math.round(splitY)}\n`+
        `LOT candidate: ${lotScan.text.trim()}\n`+
        `Description/Spec rows:\n${roi.rows.map(r=>`${Math.round(r.cy)} (${Math.round(r.confidence)}%): ${r.text}`).join('\n')}\n`+
        `Net candidate: ${netText}`,failed:{description:!safeDesc,spec:!safeSpec}};
    }finally{
      await worker.setParameters({tessedit_pageseg_mode:'3'}).catch(()=>{});
      if(image.close)image.close();
    }
  }
  // V2.4: QR payload includes NO.xxxxxx | warehouse | storage | full Lot | Part | Net.
  // Prefer this structured source over OCR. E.g. long lots must never be truncated.
  function qrFields(payload){
    const raw=safeString(payload).trim();
    const pieces=raw.split('|').map(v=>v.trim());
    if(pieces.length<6)return null;
    const first=pieces[0].match(/^NO\.?\s*(\d{4,12})$/i);
    const part=pieces[pieces.length-2],net=pieces[pieces.length-1].replace(',','.');
    const lot=pieces[pieces.length-3];
    if(!first||!validLot(lot)||!/^[0-9]{9,18}$/.test(part)||!/^[0-9]{1,7}(?:\.[0-9]{1,4})?$/.test(net))return null;
    // The two positions immediately following NO. are warehouse and storage.
    // Only accept the documented six-segment QR layout; never invent missing values.
    const exactLayout=pieces.length===6;
    const warehouse=exactLayout?pieces[1]:'';
    const location=exactLayout?pieces[2]:'';
    const validPosition=v=>v.length>0&&v.length<=80&&!/[\x00-\x1F]/.test(v);
    return {labelNo:first[1],lotNo:cleanLot(lot),partNo:part,netKg:Number(net).toFixed(3),warehouseNo:validPosition(warehouse)?warehouse:'',location:validPosition(location)?location:''};
  }
  function qrImageCanvas(image, maxSide=1650){
    const scale=Math.min(1,maxSide/Math.max(image.width,image.height));
    const c=document.createElement('canvas');c.width=Math.round(image.width*scale);c.height=Math.round(image.height*scale);
    const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,c.width,c.height);return c;
  }
  async function decodeQR(blob){
    const image=await imageToBitmap(blob);
    try{
      // Native BarcodeDetector on Chrome / Android; QR Code may appear twice.
      if('BarcodeDetector' in window){
        try{
          const detector=new BarcodeDetector({formats:['qr_code']});
          const found=await detector.detect(image);
          const strong=found.map(v=>v.rawValue).find(v=>qrFields(v));
          if(strong)return strong;
          if(found.length)return found[0].rawValue||'';
        }catch(e){console.warn('Native QR scan:',e);}
      }
      // JavaScript decoder fallback for browsers without BarcodeDetector.
      if(typeof window.jsQR==='function'){
        const c=qrImageCanvas(image),ctx=c.getContext('2d',{willReadFrequently:true});
        const d=ctx.getImageData(0,0,c.width,c.height);
        const result=window.jsQR(d.data,d.width,d.height,{inversionAttempts:'attemptBoth'});
        if(result?.data)return result.data;
        // Labels have a QR in the upper-right corner. A separate crop can
        // recover code detail when scaling the entire photo loses pixels.
        const x0=Math.round(image.width*.42), y0=0, sw=image.width-x0, sh=Math.round(image.height*.34);
        if(sw>60&&sh>60){
          const q=document.createElement('canvas');q.width=sw;q.height=sh;
          const cx=q.getContext('2d',{willReadFrequently:true});cx.drawImage(image,x0,y0,sw,sh,0,0,sw,sh);
          const pixels=cx.getImageData(0,0,sw,sh);
          return window.jsQR(pixels.data,sw,sh,{inversionAttempts:'attemptBoth'})?.data||'';
        }
      }
    }catch(err){console.warn('QR scan:',err);}
    finally{if(image.close)image.close();}
    return '';
  }
  function detailsFromTSV(tsv,image){
    const words=wordsFromTSV(tsv),w=image.width,h=image.height;
    const part=words.find(v=>v.x>.17*w&&v.x<.53*w&&v.y>.37*h&&v.y<.67*h&&/^part(?:no)?$/i.test(v.text.replace(/[^a-z]/gi,'')));
    const partY=part?.y??nearbyAnchor(tsv,image);
    const desc=words.find(v=>v.y>partY-h*.29&&v.y<partY-h*.105&&/^(?:description|depiction)/i.test(v.text));
    const spec=words.find(v=>v.x<.31*w&&v.y>partY-h*.17&&v.y<partY-h*.025&&/^spec\W*$/i.test(v.text));
    let valueX=part?part.x-w*.006:w*.267;
    if(desc){
      const prefix=/^description/i.test(desc.text)?'Description':'Depiction';
      const joined=desc.text.length>prefix.length+1;
      const guessed=desc.x+(joined?desc.w*(prefix.length/desc.text.length)-w*.022:desc.w-w*.003);
      valueX=Math.min(valueX,guessed);
    }
    valueX=Math.max(w*.17,Math.min(w*.37,valueX));
    const descStart=desc?desc.y-h*.022:partY-h*.21;
    const descEnd=spec?spec.y-h*.028:partY-h*.115;
    const specStart=spec?spec.y-h*.039:partY-h*.119;
    const specEnd=partY-h*.028;
    const group=(y0,y1,field)=>{
      const picked=words.filter(v=>v.y>=y0&&v.y<y1&&v.x<.85*w
        &&(v.x>=valueX-8||(field==='description'&&v===desc))
        &&v.text.length>=2&&(v.conf>=40||(field==='description'&&v===desc)||(/^(?:SW|S\W)\d{2,}/i.test(v.text)))
        &&!/^(?:description|depiction|spec|part|no|source|lot|gross|container|net)$/i.test(v.text));
      picked.sort((a,b)=>a.y-b.y||a.x-b.x);
      const groups=[];
      for(const v of picked){
        let g=groups.find(g=>Math.abs(g.y-v.y)<h*.018);
        if(!g){g={y:v.y,maxY:v.y+v.h,words:[]};groups.push(g);}
        g.y=Math.min(g.y,v.y);g.maxY=Math.max(g.maxY,v.y+v.h);g.words.push(v);
      }
      // One row can include multiple words; reject noise-only rows.
      return groups.filter(g=>g.words.some(v=>/[A-Za-z]{2}/.test(v.text)||/^(\d{1,3}[A-Za-z]{2,})/.test(v.text)))
        .slice(0,field==='description'?3:2)
        .map(g=>{
          const top=Math.max(0,g.y-4),bottom=Math.min(image.height,g.y+Math.min(h*.030,Math.max(h*.023,g.maxY-g.y+4)));
          const validWords=g.words.filter(v=>v.x>=valueX-8&&v.conf>=70).sort((a,b)=>a.x-b.x);
          const hasJoinedCaption=field==='description'&&g.words.some(v=>/^(?:description|depiction).{2,}/i.test(v.text));
          const avgConf=validWords.length&&!hasJoinedCaption?validWords.reduce((z,v)=>z+v.conf,0)/validWords.length:0;
          return {top,bottom,box:[valueX,top,Math.min(w*.86,valueX+w*.64),bottom],guess:g.words.map(v=>v.text).join(' '),tsvValue:validWords.map(v=>v.text).join(' '),tsvConf:avgConf};
        });
    };
    const description=group(descStart,Math.max(descStart+10,descEnd),'description');
    const specification=group(specStart,Math.max(specStart+10,specEnd),'spec');
    if(!description.length&&desc){
      const top=Math.max(0,desc.y-3);description.push({top,bottom:top+h*.030,box:[valueX,top,w*.85,top+h*.030],guess:desc.text});
    }
    // Dirty/faded labels can have a legible specification in the picture while
    // whole-photo OCR omits it from TSV (e.g. "SW104 - Used solder paste").
    // Crop the expected spec row separately instead of silently dropping it.
    if(!specification.length){
      const top=Math.max(0,partY-h*.113),bottom=Math.min(h,partY-h*.071);
      specification.push({top,bottom,box:[valueX,top,Math.min(w*.86,valueX+w*.64),bottom],guess:'[spec area fallback]',tsvValue:'',tsvConf:0});
    }
    return {description,specification,valueX,partY,descY:desc?.y,specY:spec?.y};
  }
  function acceptableFieldText(raw,kind){
    const v=cleanFocusedText(raw).replace(/\s*[-—_]{2,}\s*$/,'').replace(/\s+\|+\s*$/,'').trim();
    if(v.length<3||v.length>180||!/\w{2}/.test(v)||/^\d{7,}$/.test(v))return '';
    if(/\b(?:Description|Depiction|Spec|Part\s*No|Gross|Container|Weigher|Check|Source|Label|Lot)\b/i.test(v))return '';
    if(/[�©®¤]/.test(v)||/\b(?:FIVE we|dmi|ww ww)\b/i.test(v))return '';
    // Do not turn an uncertain OCR row into an apparently authoritative value.
    if(kind==='spec'&&v.startsWith('-----'))return '';
    return v;
  }
  // V2.4.22: Anchor actual value rows to printed horizontal rules, rather
  // than assuming that Description and Spec captions share a text baseline.
  // The first ruled value is Description; subsequent ruled values before
  // Part No. belong to the (possibly wrapped) Spec. Ambiguous layouts fall
  // back to manual review instead of cross-filling the two fields.
  // V2.4.22: Determine printed value rows from real ink BEFORE the underline.
  // Blank separators are not text rows. In the supplied label, the rules at
  // y=337,364,392,421 include a blank divider at 364: taking three consecutive
  // rules misses the two-line Spec and can also discard Description.
  function layoutValueRows(image,tsv){
    // V2.4.22: Associate actual ink-containing ruled rows with the field
    // captions, not with a guessed equally-spaced row number. Some labels
    // contain an empty separator between Description and a two-line Spec.
    const w=image.width,h=image.height,found=findRuledLines(image);
    if(!found)return null;
    const words=wordsFromTSV(tsv);
    const descHeader=words.find(v=>v.x<w*.38&&/desc/i.test(v.text)&&v.y>h*.19&&v.y<h*.49);
    const partHeader=words.find(v=>v.x<w*.57&&/^part$/i.test(v.text.replace(/[^a-z]/gi,''))&&v.y>h*.30&&v.y<h*.70);
    // Only auto-classify when the actual printed captions establish the
    // field boundaries. Without anchors, the manual crop remains available.
    if(!descHeader||!partHeader||partHeader.y<=descHeader.y)return null;
    const x0=Math.round(w*.268),x1=Math.round(w*.80);
    const maxY=partHeader.y-Math.max(h*.018,10);
    const minY=descHeader.y-Math.max(h*.008,5);
    const rows=found.lines.filter(rule=>rule>=minY&&rule<maxY).map(rule=>{
      const height=Math.max(h*.019,Math.min(h*.029,h*.024));
      const y0=Math.max(0,rule-height),y1=Math.max(y0+4,rule-Math.max(4,h*.004));
      const ink=rowInkFraction(found.ctx,x0,x1,y0,y1);
      return {rule,ink,box:[x0,y0,x1,y1]};
    }).filter(r=>r.ink>=.045);
    // Remove empty divider rows (no glyphs). One Description and up to 3
    // Spec rows are supported; ambiguity must not be silently guessed.
    if(rows.length<2||rows.length>4)return null;
    const descRow=rows[0],specRows=rows.slice(1);
    if(descRow.rule>descHeader.y+h*.065)return null;
    if(specRows[0].rule-descRow.rule<h*.028)return null;
    if(specRows.some((r,i)=>i>0&&(r.rule-specRows[i-1].rule)>h*.07))return null;
    return [{field:'description',...descRow},...specRows.map(r=>({field:'spec',...r}))];
  }

  function detailLineAgreement(a,b){
    const normalized=x=>safeString(x).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const aa=normalized(a),bb=normalized(b);
    if(!aa||!bb)return false;
    if(Math.abs(aa.length-bb.length)>Math.max(2,Math.ceil(Math.max(aa.length,bb.length)*.13)))return false;
    let prev=Array.from({length:bb.length+1},(_,i)=>i);
    for(let i=0;i<aa.length;i++){
      const row=[i+1];
      for(let j=0;j<bb.length;j++)row.push(Math.min(row[j]+1,prev[j+1]+1,prev[j]+(aa[i]===bb[j]?0:1)));
      prev=row;
    }
    return prev[bb.length]/Math.max(aa.length,bb.length)<=.15;
  }
  function cleanLayoutCandidate(raw,field){
    const text=acceptableFieldText(raw,field);
    if(!text||/\b(?:Spec|Description|Part\s*No|LOT|NET|Gross|Container)\b/i.test(text))return '';
    if(/(?:^|\s)(?:[|_]{2,}|[©®])/.test(text))return '';
    return text;
  }
  async function recognizeRuledLayout(worker,photoBlob,tsv){
    const image=await imageToBitmap(photoBlob);
    try{
      const rows=layoutValueRows(image,tsv);
      if(!rows)return null;
      const picked={description:[],spec:[]},debug=[];
      const failed={description:0,spec:0};
      for(const row of rows){
        await worker.setParameters({tessedit_pageseg_mode:'7'});
        const first=await worker.recognize(contrastCrop(image,row.box).canvas);
        const second=await worker.recognize(makeTextStrip(image,row.box,'soft'));
        const a=cleanLayoutCandidate(first?.data?.text||'',row.field);
        const b=cleanLayoutCandidate(second?.data?.text||'',row.field);
        const agreement=detailLineAgreement(a,b);
        const confidence=Math.min(first?.data?.confidence||0,second?.data?.confidence||0);
        debug.push(`${row.field} rule=${Math.round(row.rule)} agree=${agreement} confidence=${Math.round(confidence)} A=${a} B=${b}`);
        if(agreement&&confidence>=55){
          picked[row.field].push((first.data.confidence>=second.data.confidence?a:b));
        }else failed[row.field]++;
      }
      // A weak Spec row cannot invalidate a separately verified Description.
      // Never invent missing lines in multi-line Spec: request review instead.
      const description=picked.description.length===1&&!failed.description?picked.description[0]:'';
      const spec=picked.spec.length===rows.length-1&&!failed.spec?mergeRecognizedLines(picked.spec):'';
      return {parsed:{description,spec},raw:'[V2.4.22 ruled layout]\n'+debug.join('\n'),uncertain:!!(failed.description||failed.spec)};
    }finally{
      await worker.setParameters({tessedit_pageseg_mode:'3'}).catch(()=>{});
      if(image.close)image.close();
    }
  }
  function preventFieldCrossing(fields){
    const d=safeString(fields.description),s=safeString(fields.spec);
    if(!d||!s)return fields;
    // Detect accidental copying of the same line into both fields.
    const norm=v=>v.toUpperCase().replace(/[^A-Z0-9]/g,'');
    const dd=norm(d),ss=norm(s);
    if(dd.length>=8&&ss.length>=8&&(dd===ss||dd.includes(ss)||ss.includes(dd)))return {description:'',spec:''};
    // A Description that starts with a complete Spec line is also ambiguous.
    const firstSpec=s.split(/\s+/).slice(0,4).join(' ');
    if(firstSpec.length>=12&&norm(d).includes(norm(firstSpec)))return {description:'',spec:''};
    return fields;
  }
  async function recognizeStructuredDetails(worker,photoBlob,tsv){
    const image=await imageToBitmap(photoBlob);
    try{
      const areas=detailsFromTSV(tsv,image),output={description:'',spec:''},log=[],candidates={description:[],spec:[]},evidence=[];
      for(const [field,rows] of [['description',areas.description],['spec',areas.specification]]){
        const accepted=[];
        for(const row of rows){
          await worker.setParameters({tessedit_pageseg_mode:'7'});
          const softened=contrastCrop(image,row.box);
          const r=await worker.recognize(softened.canvas);
          // OCR engine confidence alone can be high even for invented letters.
          // V2.4 only fills a row automatically when independent readings agree.
          const firstValue=acceptableFieldText(r?.data?.text||'',field);
          const firstConfidence=r?.data?.confidence??0;
          const b=await worker.recognize(makeTextStrip(image,row.box,'soft'));
          const secondValue=acceptableFieldText(b?.data?.text||'',field);
          const secondConfidence=b?.data?.confidence??0;
          const tsvValue=acceptableFieldText(row.tsvValue||'',field);
          const normalized=v=>safeString(v).toUpperCase().replace(/[^A-Z0-9]/g,'');
          const near=(a,b)=>{
            const aa=normalized(a),bb=normalized(b);if(!aa||!bb)return false;
            // Fast prefix edit estimate; differing length alone rejects truncated words.
            if(Math.abs(aa.length-bb.length)>Math.max(2,Math.ceil(Math.max(aa.length,bb.length)*.18)))return false;
            const costs=Array.from({length:bb.length+1},(_,i)=>i);
            for(let i=1;i<=aa.length;i++){
              let prev=costs[0];costs[0]=i;
              for(let j=1;j<=bb.length;j++){
                const was=costs[j];costs[j]=Math.min(costs[j]+1,costs[j-1]+1,prev+(aa[i-1]===bb[j-1]?0:1));prev=was;
              }
            }
            return costs[bb.length]/Math.max(aa.length,bb.length)<=.22;
          };
          const agreed=near(firstValue,secondValue)||
            (row.tsvConf>=88&&(near(tsvValue,firstValue)||near(tsvValue,secondValue)));
          const choices=[{value:firstValue,conf:firstConfidence},{value:secondValue,conf:secondConfidence}];
          if(row.tsvConf>=88)choices.push({value:tsvValue,conf:row.tsvConf});
          const winner=choices.filter(x=>x.value&&x.conf>=64).sort((a,b)=>b.conf-a.conf)[0];
          // V2.4.22: A high-quality full-photo TSV reading can rescue a row
          // when one repeat OCR pass reads the SAME prefix but adds noise.
          // This is evidence corroboration, not text completion or guessing.
          // Require both a strong TSV row and a visually similar crop reading.
          const tsvNorm=normalized(tsvValue);
          const corroboratesTSV=(crop,confidence)=>{
            const n=normalized(crop);
            return row.tsvConf>=88 && confidence>=35 && tsvNorm.length>=6 &&
              n.startsWith(tsvNorm) && n.length<=tsvNorm.length+Math.max(5,Math.ceil(tsvNorm.length*.4));
          };
          const rescued=!agreed&&(corroboratesTSV(firstValue,firstConfidence)||corroboratesTSV(secondValue,secondConfidence));
          const value=rescued?tsvValue:(agreed&&winner?winner.value:'');
          const chosenConfidence=rescued?row.tsvConf:(winner?.conf||0);
          log.push(`[${field} y=${Math.round(row.top)} agreement=${agreed} rescued=${rescued} first=${Math.round(firstConfidence)}:${firstValue} | second=${Math.round(secondConfidence)}:${secondValue} | TSV=${Math.round(row.tsvConf||0)}:${tsvValue}`);
          evidence.push({field,y:row.top,tsv:tsvValue,tsvConf:row.tsvConf||0,
            first:firstValue,firstConf:firstConfidence,second:secondValue,secondConf:secondConfidence});
          if(value){accepted.push(value);candidates[field].push({text:value,y:row.top,confidence:chosenConfidence});}
        }
        if(accepted.length&&accepted.length===rows.length){
          output[field]=mergeRecognizedLines(accepted).replace(/\s+([),])/g,'$1').replace(/-\s+/g,'-');
        }
      }
      return {parsed:output,candidates,evidence,imageHeight:image.height,raw:`[V2.4 row OCR; x=${Math.round(areas.valueX)}, part=${Math.round(areas.partY)}]\n${log.join('\n')}`};
    }finally{
      await worker.setParameters({tessedit_pageseg_mode:'3'}).catch(()=>{});
      if(image.close)image.close();
    }
  }
  // V2.4.22: Reconcile individual independently validated OCR rows rather
  // than trusting the legacy Description/Spec crop groups. On some label
  // layouts the first Spec row is returned as both the second Description
  // candidate and the first Spec candidate. Match that overlap by BOTH
  // text and vertical position, then keep the earlier Description row.
  // If boundaries cannot be proven, do not fill uncertain fields.
  function reconcileDetailRows(scan){
    const d=(scan?.candidates?.description||[]).slice().sort((a,b)=>a.y-b.y);
    const specRows=(scan?.candidates?.spec||[]).slice().sort((a,b)=>a.y-b.y);
    const height=scan?.imageHeight||1000;
    const trace=[];
    if(!d.length||!specRows.length||specRows.length>3)return {parsed:{description:'',spec:''},raw:'[V2.4.22 line reconciliation] insufficient validated lines'};
    // An OCR crop may start above a line and include text belonging to the
    // neighboring field; its crop top is NOT the line's true y coordinate.
    // Compare independently recognized TEXT first, then check its order.
    const sameSpecLine=row=>specRows.some(spec=>
      detailLineAgreement(row.text,spec.text) ||
      (row.text.length>12&&spec.text.length>12&&
       (row.text.toUpperCase().replace(/[^A-Z0-9]/g,'').startsWith(spec.text.toUpperCase().replace(/[^A-Z0-9]/g,'')) ||
        spec.text.toUpperCase().replace(/[^A-Z0-9]/g,'').startsWith(row.text.toUpperCase().replace(/[^A-Z0-9]/g,''))))
    );
    const duplicate=d.filter(sameSpecLine);
    const unique=d.filter(row=>!sameSpecLine(row));
    const ordered=specRows.every((r,i)=>i===0||r.y-specRows[i-1].y>Math.max(8,height*.007));
    // One independently corroborated Description line preceding the first
    // Spec line. All other Description candidates must duplicate Spec lines.
    const independent=unique.length===1&&duplicate.length===d.length-1&&
      unique[0].y<specRows[0].y-Math.max(10,height*.009)&&ordered;
    const proposed=independent?{description:unique[0].text,spec:mergeRecognizedLines(specRows.map(v=>v.text))}:{description:'',spec:''};
    const safe=preventFieldCrossing(proposed);
    trace.push(`Description candidates=${d.map(v=>Math.round(v.y)+':'+v.text).join(' / ')}`);
    trace.push(`Spec candidates=${specRows.map(v=>Math.round(v.y)+':'+v.text).join(' / ')}`);
    trace.push(`unique=${unique.length} matchedSpec=${duplicate.length} ordered=${ordered} validated=${independent&&!!safe.description&&!!safe.spec}`);
    return {parsed:safe,raw:'[V2.4.22 line reconciliation]\n'+trace.join('\n')};
  }
  // V2.4.22: Combine independent evidence without assuming that the
  // Description caption and its value occupy the same baseline. Some printed
  // labels place the value ABOVE its caption; other OCR passes join them.
  // No template strings or material names are hardcoded here.
  function recoverDetailsFromEvidence(raw,scan){
    const evidence=(scan?.evidence||[]).slice().sort((a,b)=>a.y-b.y);
    const lines=safeString(raw).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const norm=x=>safeString(x).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const shared=(a,b)=>{
      const x=norm(a),y=norm(b);let longest=0;
      for(let i=0;i<x.length;i++)for(let j=0;j<y.length;j++){
        let n=0;while(i+n<x.length&&j+n<y.length&&x[i+n]===y[j+n])n++;
        if(n>longest)longest=n;
      }
      return longest;
    };
    const clean=x=>safeString(x).replace(/^[|;:.,\s]+|[|;:.,\s]+$/g,'').replace(/\s+/g,' ').trim();
    const dangerous=x=>/\b(?:Part\s*No|LOT\s*No|NET|Gross|Container|Date|Weigher|Check|Source)\b/i.test(x);
    const candidates=[];
    for(let i=0;i<lines.length;i++){
      const m=lines[i].match(/\bDescription\s*[:：]?\s*(.*)$/i);
      if(!m)continue;
      if(m[1]?.trim())candidates.push(clean(m[1]));
      // A value printed above the caption can be the immediately preceding
      // line, unless it is an administrative field or contains field labels.
      if(i>0&&!dangerous(lines[i-1])&&!/\b(?:Description|Spec)\b/i.test(lines[i-1]))
        candidates.push(clean(lines[i-1].replace(/^\W{0,4}/,'')));
    }
    const descEvidence=evidence.filter(e=>e.field==='description');
    let pickedDescription=null;
    for(const c of candidates){
      if(c.length<5||c.length>90||dangerous(c)||/\b(?:Description|Spec)\b/i.test(c))continue;
      const corroborating=descEvidence.find(e=>
        [e.tsv,e.first,e.second].some(x=>norm(x).length>=4&&shared(x,c)>=4&&
          shared(x,c)>=Math.min(7,Math.ceil(norm(x).length*.45))));
      if(corroborating){pickedDescription={value:c,y:corroborating.y};break;}
    }
    const log=[];
    log.push('description '+(pickedDescription?'verified from raw and region OCR':'not corroborated'));
    // High-confidence TSV lines can recover an OCR crop discarded because
    // its TWO image treatments disagreed. Each line must also be recognizable
    // in the unmodified full-photo text, independently of its field guess.
    const specCandidates=evidence.filter(e=>e.tsvConf>=85&&e.tsv.length>=9&&
      (!pickedDescription||e.y>pickedDescription.y+12)&&
      norm(e.tsv)!==norm(pickedDescription?.value||'')&&
      (e.firstConf>=35||e.secondConf>=35)&&
      [e.first,e.second].some(x=>shared(x,e.tsv)>=Math.max(7,Math.floor(norm(e.tsv).length*.30)))&&
      lines.some(line=>shared(line,e.tsv)>=Math.max(9,Math.floor(norm(e.tsv).length*.58))));
    const unique=[];
    for(const e of specCandidates){
      if(unique.some(x=>Math.abs(x.y-e.y)<12||norm(x.tsv)===norm(e.tsv)))continue;
      unique.push(e);
    }
    // Never save a partial multi-line specification as if it were complete.
    // Require exactly the number of visually supported lines detected after
    // the Description row, and no ignored high-confidence line in between.
    const allSpecLike=evidence.filter(e=>e.tsvConf>=85&&e.tsv.length>=9&&
      (!pickedDescription||e.y>pickedDescription.y+12)&&
      norm(e.tsv)!==norm(pickedDescription?.value||''));
    const descCaptionIndex=lines.findIndex(line=>/\bDescription/i.test(line));
    const partCaptionIndex=lines.findIndex((line,i)=>i>descCaptionIndex&&/\bPart\s*(?:No\.?|Number)/i.test(line));
    const rawSpecLines=descCaptionIndex>=0&&partCaptionIndex>descCaptionIndex?
      lines.slice(descCaptionIndex+1,partCaptionIndex).filter(line=>
        line.length>=16&&((line.match(/[A-Za-z]{3,}/g)||[]).length>=3)&&!dangerous(line)):[];
    const specReady=pickedDescription&&unique.length>=1&&unique.length<=3&&
      (!rawSpecLines.length||unique.length>=Math.min(3,rawSpecLines.length))&&
      unique.length===allSpecLike.length&&
      unique.every((e,i)=>i===0||e.y>unique[i-1].y+12);
    log.push('spec candidates='+allSpecLike.length+' verified='+unique.length+' complete='+!!specReady);
    const proposed={description:pickedDescription?.value||'',spec:specReady?mergeRecognizedLines(unique.map(e=>e.tsv)):''};
    return {parsed:preventFieldCrossing(proposed),raw:'[V2.4.22 raw + region corroboration]\n'+log.join('\n')};
  }
  // V2.4.22: Independently scan Description from its own printed row and Spec
  // from the subsequent multi-line value block.  Never use the older TSV
  // classification (which mistook the first Spec line for Description) as a
  // replacement for either field.  Fail closed when anchors disagree.
  async function recognizeAnchoredDetails(worker,photoBlob,tsv){
    const image=await imageToBitmap(photoBlob);
    try{
      const w=image.width,h=image.height,words=wordsFromTSV(tsv);
      const normWord=v=>safeString(v).toLowerCase().replace(/[^a-z]/g,'');
      const part=words.find(v=>v.x>.18*w&&v.x<.52*w&&v.y>.34*h&&v.y<.68*h&&normWord(v.text)==='part');
      const desc=words.find(v=>v.x<.43*w&&v.y>.18*h&&v.y<.53*h&&normWord(v.text).includes('description'));
      const source=words.find(v=>v.x<.47*w&&v.y>.16*h&&v.y<.5*h&&normWord(v.text).includes('source'));
      const log=[];
      let descriptionCandidate='';
      let descriptionIndependent='';
      let specIndependent=[];
      if(!part||!desc||!(desc.y<part.y)|| (source&&desc.y<=source.y)){
        return {parsed:{description:'',spec:''},raw:'[V2.4.22 anchored OCR unavailable: caption anchors missing or unordered]'};
      }
      // Source and Part are real text anchors from the photograph, not a
      // hardcoded photo-height percentage.  The value column begins at Part.
      const x0=Math.max(0,Math.round(part.x-6)),x1=Math.min(w,Math.round(w*.84));
      const dy=Math.max(4,Math.round(h*.008));
      const descBox=[x0,Math.max(0,desc.y-dy),x1,Math.min(h,desc.y+desc.h+dy)];
      const specBox=[x0,Math.min(h,desc.y+desc.h+dy+2),x1,Math.max(0,part.y-Math.round(h*.018))];
      if(descBox[3]-descBox[1]<12||specBox[3]-specBox[1]<24||specBox[1]>=specBox[3]){
        return {parsed:{description:'',spec:''},raw:'[V2.4.22 anchored OCR unavailable: invalid crop sizes]'};
      }
      const readings=async(box,psm,field)=>{
        await worker.setParameters({tessedit_pageseg_mode:psm});
        const a=await worker.recognize(contrastCrop(image,box).canvas);
        const b=await worker.recognize(makeTextStrip(image,box,'soft'));
        const cleanLines=v=>safeString(v).split(/\r?\n/).map(x=>acceptableFieldText(x,field)).filter(Boolean);
        const aa=cleanLines(a?.data?.text),bb=cleanLines(b?.data?.text);
        // Keep independent readings as evidence only; no automatic fill here.
        if(field==='description'&&bb.length===1)descriptionIndependent=bb[0];
        if(field==='spec'&&bb.length>=1&&bb.length<=3)specIndependent=bb.slice();
        const same=aa.length===bb.length&&aa.length>0&&aa.every((v,i)=>detailLineAgreement(v,bb[i]));
        const conf=Math.min(a?.data?.confidence||0,b?.data?.confidence||0);
        // A second crop can append rule noise even when its text begins with
        // the same clear Description. Keep this as a candidate, NOT an accepted
        // value; the full-photo OCR must corroborate it independently below.
        if(field==='description'&&aa.length===1&&bb.length===1){
          const norm=v=>safeString(v).toUpperCase().replace(/[^A-Z0-9]/g,'');
          const av=norm(aa[0]),bv=norm(bb[0]);
          if(av.length>=7&&bv.startsWith(av)&&bv.length<=av.length+8&&
              (a?.data?.confidence||0)>=55&&(b?.data?.confidence||0)>=35){
            descriptionCandidate=aa[0];
            log.push('Description candidate: two independent crops share a complete prefix; requires raw-text corroboration');
          }
        }
        log.push(`${field}: box=${box.map(Math.round).join(',')} agreement=${same} confidence=${Math.round(conf)} A=${aa.join(' / ')} B=${bb.join(' / ')}`);
        if(!same||conf<57||aa.length>(field==='description'?1:3))return '';
        // No auto-completion of missing lines: the same number of lines must
        // be read independently, or the user confirms a precision crop.
        return aa.join(' ').replace(/\s+([),])/g,'$1');
      };
      const description=await readings(descBox,'7','description');
      const spec=await readings(specBox,'6','spec');
      return {parsed:preventFieldCrossing({description,spec}),descriptionCandidate,
        descriptionIndependent,specIndependent,raw:'[V2.4.22 anchored OCR]\n'+log.join('\n')};
    }finally{
      await worker.setParameters({tessedit_pageseg_mode:'3'}).catch(()=>{});
      if(image.close)image.close();
    }
  }
  // V2.4.22: Reconcile only independently observed text, never synthesize
  // a missing character. Compare raw whole-photo lines with a second crop.
  function recoverFromIndependentLines(raw,anchored){
    const rows=safeString(raw).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const norm=s=>safeString(s).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const matches=(source,crop)=>{
      const a=norm(source),b=norm(crop);
      if(a.length<7||b.length<7)return false;
      if(a.includes(b)||b.includes(a))return Math.min(a.length,b.length)/Math.max(a.length,b.length)>=.72;
      let best=0;
      for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
        let n=0;while(a[i+n]&&b[j+n]&&a[i+n]===b[j+n])n++;
        best=Math.max(best,n);
      }
      return best/Math.min(a.length,b.length)>=.76 &&
        Math.abs(a.length-b.length)<=Math.max(5,Math.ceil(b.length*.25));
    };
    const descIdx=rows.findIndex(s=>/\bDescription\s*[:：]?/i.test(s));
    const partIdx=rows.findIndex((s,i)=>i>descIdx&&/\bPart\s*No\.?/i.test(s));
    let description='',spec='';const log=[];
    if(descIdx>=0){
      const m=rows[descIdx].match(/\bDescription\s*[:：]?\s*(.+)$/i);
      const source=m?m[1].trim():'';
      const independent=anchored?.descriptionIndependent||'';
      // An attached caption is convincing only with separate crop support.
      if(source && source.length<=90 && !/\b(?:Lot|Part|Spec|NET)\b/i.test(source) && matches(source,independent)){
        description=source.replace(/^[^A-Za-z0-9]+|[|_]+$/g,'').trim();
      }
      log.push('Description '+(description?'raw caption + separate crop agree':'needs manual review'));
    }
    // Spec must have two corroborated lines if two are visibly present.
    if(descIdx>=0&&partIdx>descIdx){
      const rawBetween=rows.slice(descIdx+1,partIdx).filter(s=>/[A-Za-z]{3,}/.test(s));
      const candidate=(anchored?.specIndependent||[]).filter(s=>s.length>=8);
      const matched=[];
      for(const crop of candidate){
        const found=rawBetween.find(r=>matches(r,crop));
        if(found)matched.push(crop);
      }
      // If the crop has two distinct matches, preserve their own contents;
      // do not attempt to complete a truncated final word.
      if(candidate.length>=1&&candidate.length<=3&&matched.length===candidate.length&&
          matched.every((s,i)=>i===0||norm(s)!==norm(matched[i-1]))) {
        spec=mergeRecognizedLines(matched);
      }
      log.push(`Spec independent lines=${candidate.length} corroborated=${matched.length} ${spec?'accepted':'needs manual review'}`);
    }
    return {parsed:preventFieldCrossing({description,spec}),raw:'[V2.4.22 independent evidence]\n'+log.join('\n')};
  }
  // V2.4.22: recover an explicitly observed word split by OCR line wrapping.
  // Requires evidence from the full-photo text AND high-confidence independent
  // TSV words. Does not use any particular material name or dictionary.
  function recoverWrappedSpecEvidence(raw,scan){
    const lines=safeString(raw).split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
    const norm=v=>safeString(v).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const evidence=scan?.evidence||[];
    const descIndex=lines.findIndex(v=>/\bDescription\b/i.test(v));
    const partIndex=lines.findIndex((v,i)=>i>descIndex&&/\bPart\s*No\.?\b/i.test(v));
    const log=[];
    if(descIndex<0||partIndex<=descIndex+1)return {parsed:{description:'',spec:''},raw:'[V2.4.22 wrapped evidence] printed anchors not verified'};
    const after=lines[descIndex].replace(/^.*?\bDescription\s*[:：]?\s*/i,'').trim();
    const previous=lines[descIndex-1]||'';
    const candidateDescription=(after.length>=3?after:previous).replace(/^[^A-Za-z0-9]+/,'').trim();
    const descConfirmed=candidateDescription.length>=3&&candidateDescription.length<=90&&
      !/\b(?:Source|Part|Lot|Spec|NET|Gross|Container)\b/i.test(candidateDescription)&&
      evidence.some(e=>e.field==='description'&&e.tsvConf>=85&&norm(e.tsv)===norm(candidateDescription));
    const description=descConfirmed?candidateDescription:'';
    log.push(`description=${descConfirmed?'corroborated':'needs review'}`);
    // Candidate spec rows must be actually visible between the Description and
    // Part No. captions; a short trailing fragment is accepted only when it
    // appears on the next line and is independently read by TSV OCR.
    const between=lines.slice(descIndex+1,partIndex);
    const meaningful=between.map((value,index)=>({value,index}))
      .filter(r=>r.value.length>=8&&/[A-Za-z]{3,}/.test(r.value)&&
        !/\b(?:Spec|Description|Source|NET|Gross|Part)\b/i.test(r.value));
    if(meaningful.length!==1){
      log.push(`spec long lines=${meaningful.length} (not single-line wrap)`);
      return {parsed:{description,spec:''},raw:'[V2.4.22 wrapped evidence]\n'+log.join('\n')};
    }
    const main=meaningful[0];
    const specSupport=evidence.some(e=>e.tsvConf>=85&&norm(e.tsv).length>=12&&
      (norm(main.value).startsWith(norm(e.tsv))||norm(e.tsv).startsWith(norm(main.value)))&&
      Math.min(norm(main.value).length,norm(e.tsv).length)/Math.max(norm(main.value).length,norm(e.tsv).length)>=.8);
    // Exact written fragment e.g. 'al)' after 'met' becomes 'metal)'.
    // No missing characters are invented; we only concatenate OCR-observed text.
    const suffix=between[main.index+1]||'';
    const suffixSupported=/^[A-Za-z]{1,4}[)\]]$/.test(suffix)&&evidence.some(e=>e.tsvConf>=85&&norm(e.tsv)===norm(suffix));
    const follows=main.index+2===between.length ||
      between.slice(main.index+2).every(v=>/^\d{8,18}$/.test(v)||(!/[A-Za-z]{3}/.test(v)&&v.length<4));
    const spec=specSupport&&suffixSupported&&follows&&/[a-z]$/i.test(main.value)?
      (main.value+suffix).replace(/\s+([),])/g,'$1'):'';
    log.push(`spec main=${specSupport?'confirmed':'unconfirmed'} suffix=${suffixSupported?'confirmed':'unconfirmed'} contiguous=${follows} ${spec?'complete':'review'}`);
    return {parsed:preventFieldCrossing({description,spec}),raw:'[V2.4.22 wrapped evidence]\n'+log.join('\n')};
  }
  // V2.4.22: Some labels print their Spec caption AFTER its one-line value,
  // and the Description caption after both Description and Spec values.
  // Full-page OCR preserves the caption order better than cropped line OCR.
  // Only recover when original OCR and high-confidence TSV evidence agree;
  // never assume any specific material name, specification or spelling.
  function recoverReverseCaptionOrder(raw,scan){
    const lines=safeString(raw).split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
    const log=['[V2.4.22 reverse caption evidence]'];
    const specAt=lines.findIndex(v=>/^\s*(?:[A-Za-z]{0,3}\s+)?Spec\s*[:：]?\s*$/i.test(v));
    const descAt=lines.findIndex((v,i)=>i>specAt&&/^\s*Description\s*[:：]?\s*$/i.test(v));
    const sourceAt=lines.findIndex(v=>/\bSource\b/i.test(v));
    const partAt=lines.findIndex((v,i)=>i>descAt&&/\bPart\s*No\b/i.test(v));
    if(!(sourceAt>=0&&sourceAt<specAt&&specAt<descAt&&descAt<partAt)){
      log.push('caption order does not match reverse-row layout');
      return {parsed:{description:'',spec:''},raw:log.join('\n')};
    }
    const norm=v=>safeString(v).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const body=lines.slice(sourceAt+1,specAt);
    const evidence=(scan?.evidence||[]).filter(e=>e.tsvConf>=88&&e.tsv&&
      !/\b(?:Source|Description|Spec|Part|Gross|NET|Container)\b/i.test(e.tsv));
    const matched=evidence.filter(e=>body.some(line=>{
      const a=norm(e.tsv),b=norm(line);
      return a.length>=4&&b.length>=a.length&&b.includes(a);
    })).sort((a,b)=>a.y-b.y);
    // The last distinct row is the printed Spec value, not a repeat of Description.
    const unique=[];
    for(const e of matched){if(!unique.some(v=>Math.abs(v.y-e.y)<15||norm(v.tsv)===norm(e.tsv)))unique.push(e);}
    const candidateSpec=unique[unique.length-1];
    const descriptions=unique.slice(0,-1);
    // Require 1-3 independently read Description rows, exactly one Spec row,
    // consistent vertical order, and no unverified text row in this block.
    const visuallySupported=body.filter(v=>/[A-Za-z]{3,}/.test(v)&&!/\b(?:Lot|Source|Description|Part|Gross|NET)\b/i.test(v));
    const sufficient=unique.length>=2&&unique.length<=4&&descriptions.length>=1&&
      descriptions.every(v=>v.y<candidateSpec.y-12)&&
      visuallySupported.length===unique.length;
    log.push('source/spec/description/part order='+[sourceAt,specAt,descAt,partAt].join(','));
    log.push('matched='+unique.map(e=>Math.round(e.y)+':'+e.tsv).join(' / '));
    log.push('raw rows='+visuallySupported.length+' validated='+sufficient);
    if(!sufficient)return {parsed:{description:'',spec:''},raw:log.join('\n')};
    const result=preventFieldCrossing({description:mergeRecognizedLines(descriptions.map(v=>v.tsv)),spec:candidateSpec.tsv});
    return {parsed:result,raw:log.join('\n')};
  }
  // V2.4.22: For the observed layout with Description text on its caption row,
  // followed by additional Description rows and a short Spec value ABOVE Spec's
  // caption, reconstruct from spatially ordered, independently observed lines.
  // No names, material types or specifications are built into this rule.
  function recoverCaptionFollowingValue(raw,scan){
    const lines=safeString(raw).split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    const log=['[V2.4.22 caption-following-value evidence]'];
    const normalized=s=>safeString(s).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const sourceAt=lines.findIndex(s=>/\bSource\b/i.test(s));
    const descAt=lines.findIndex((s,i)=>i>sourceAt&&/\bDescription\b/i.test(s));
    const specAt=lines.findIndex((s,i)=>i>descAt&&/\bSpec\b/i.test(s));
    const partAt=lines.findIndex((s,i)=>i>specAt&&/\bPart\s*No\b/i.test(s));
    if(!(sourceAt>=0&&descAt>sourceAt&&specAt>descAt&&partAt>specAt)){
      log.push('required printed caption sequence not found');
      return {parsed:{description:'',spec:''},raw:log.join('\n')};
    }
    const evidence=(scan?.evidence||[]).filter(e=>e.tsvConf>=88&&e.tsv).sort((a,b)=>a.y-b.y);
    const unique=[];
    for(const e of evidence){if(!unique.some(x=>Math.abs(x.y-e.y)<20))unique.push(e);}
    // The cropped line detector must independently see 2-3 Description rows
    // followed by a physically distinct final Spec row.
    if(unique.length<3||unique.length>4){log.push('expected 3-4 independently read rows; found '+unique.length);return {parsed:{description:'',spec:''},raw:log.join('\n')};}
    const fieldLines=lines.slice(descAt,specAt);
    const best=[];
    for(const e of unique){
      const candidates=[{value:e.first,conf:e.firstConf},{value:e.tsv,conf:e.tsvConf},{value:e.second,conf:e.secondConf}]
        .filter(x=>x.value&&x.conf>=60).sort((a,b)=>{
          const la=normalized(a.value).length,lb=normalized(b.value).length;
          return Math.abs(la-lb)>3?lb-la:b.conf-a.conf;
        });
      // The candidate must be supported by the original full-page OCR in the
      // same caption interval. Permit a missing initial glyph; never add a word.
      const good=candidates.find(x=>{
        const n=normalized(x.value);if(n.length<4)return false;
        return fieldLines.some(line=>{
          const r=normalized(line.replace(/^.*?\bDescription\b\s*[:：>]?/i,''));
          return r.includes(n)||(n.length>=9&&r.includes(n.slice(1)))||
            (r.length>=n.length-2&&n.includes(r)&&r.length>=4);
        });
      });
      if(!good){log.push('missing corroboration y='+Math.round(e.y));return {parsed:{description:'',spec:''},raw:log.join('\n')};}
      best.push({y:e.y,value:good.value,conf:good.conf});
    }
    // Only the final printed line may be Spec, and it must be independently
    // detected in the spec candidate area, not just inferred from an English word.
    const last=best[best.length-1];
    const specEvidence=(scan?.evidence||[]).some(e=>e.field==='spec'&&Math.abs(e.y-last.y)<20&&e.tsvConf>=88&&
      normalized(e.tsv)===normalized(last.value));
    const sorted=best.every((e,i)=>i===0||e.y-best[i-1].y>25);
    if(!specEvidence||!sorted){log.push('spec corroboration or line order failed');return {parsed:{description:'',spec:''},raw:log.join('\n')};}
    const proposed=preventFieldCrossing({description:mergeRecognizedLines(best.slice(0,-1).map(e=>e.value)),spec:last.value});
    log.push('lines='+best.map(e=>Math.round(e.y)+':'+e.value).join(' / '));
    log.push('validated='+Boolean(proposed.description&&proposed.spec));
    return {parsed:proposed,raw:log.join('\n')};
  }
  // V2.4.22: A caption can precede TWO Description rows followed by a short
  // Spec value immediately ABOVE the printed Spec caption. This is a separate
  // evidence-based path, not a generic reclassification of arbitrary rows.
  // Every output line must be witnessed by both the full-page text and an
  // independently OCR-read physical row. Never infer a value from its meaning.
  function recoverDescriptionWithTrailingSpec(raw,scan){
    const log=['[V2.4.22 caption-separated field evidence]'];
    const rawLines=safeString(raw).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const norm=x=>safeString(x).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const clean=x=>safeString(x).replace(/^\s*[^A-Za-z0-9(]{0,5}\s*/,'').replace(/\s*[|_]+\s*$/,'').trim();
    const dAt=rawLines.findIndex(x=>/\bDescription\b/i.test(x));
    const spAt=rawLines.findIndex((x,i)=>i>dAt&&/^\s*(?:[^A-Za-z0-9\s]{0,4}\s*)?Spec\s*[:;.\-]*\s*$/i.test(x));
    const partAt=rawLines.findIndex((x,i)=>i>spAt&&/\bPart\s*No\b/i.test(x));
    if(!(dAt>=0&&spAt>dAt+2&&partAt>spAt)){
      log.push('caption order not sufficient');
      return {parsed:{description:'',spec:''},raw:log.join('\n'),layout:false};
    }
    const inline=rawLines[dAt].replace(/^.*?\bDescription\s*[:：>\-]?\s*/i,'').trim();
    const content=[inline,...rawLines.slice(dAt+1,spAt)].filter(x=>norm(x).length>=4);
    if(content.length<3||content.length>4){
      log.push('expected 2-3 Description rows and one Spec row; observed='+content.length);
      return {parsed:{description:'',spec:''},raw:log.join('\n'),layout:false};
    }
    const ev=(scan?.evidence||[]).filter(x=>x.tsv&&x.tsvConf>=87).sort((a,b)=>a.y-b.y);
    const seen=[];
    const distance=(a,b)=>{
      a=norm(a);b=norm(b);
      if(!a||!b)return 1;
      let row=Array.from({length:b.length+1},(_,i)=>i);
      for(let i=1;i<=a.length;i++){
        const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;
      }
      return row[b.length]/Math.max(a.length,b.length);
    };
    const values=[];
    for(let i=0;i<content.length;i++){
      const target=content[i];
      const match=ev.find(e=>!seen.includes(e)&&[e.tsv,e.first,e.second].some(v=>v&&distance(v,target)<=.22));
      if(!match){log.push(`row ${i+1} not corroborated`);return {parsed:{description:'',spec:''},raw:log.join('\n'),layout:true};}
      seen.push(match);
      // Prefer a cleaner independently observed reading if it is adequately
      // similar to both the full-photo line and the high-confidence TSV line.
      const choices=[{v:match.first,c:match.firstConf||0},{v:match.tsv,c:match.tsvConf||0},{v:match.second,c:match.secondConf||0}]
        .filter(z=>z.v&&distance(z.v,target)<=.22&&(distance(z.v,match.tsv)<=.24||norm(z.v).includes(norm(match.tsv))||norm(match.tsv).includes(norm(z.v))))
        .sort((a,b)=>{
          const penalty=v=>/[|_—]{2,}|[©®]/.test(v)?15:0;
          const lengthGap=Math.abs(norm(a.v).length-norm(target).length)-Math.abs(norm(b.v).length-norm(target).length);
          return lengthGap!==0?lengthGap*5:(b.c-penalty(b.v))-(a.c-penalty(a.v));
        });
      let value=clean(choices[0]?.v||match.tsv);
      // Ensure the chosen candidate is not truncated relative to the printed
      // line, except for a single leading character independently observed.
      if(norm(value).length<norm(target).length-2||norm(value).length>norm(target).length+3){
        log.push(`row ${i+1} candidate length mismatch`);return {parsed:{description:'',spec:''},raw:log.join('\n'),layout:true};
      }
      values.push({y:match.y,text:value});
    }
    const ordered=values.every((v,i)=>i===0||v.y>values[i-1].y+20);
    const specLast=seen[seen.length-1];
    const specSeparate=(scan?.evidence||[]).some(e=>e.field==='spec'&&Math.abs(e.y-specLast.y)<20&&
      e.tsvConf>=85&&distance(e.tsv,specLast.tsv)<=.15);
    if(!ordered||!specSeparate){
      log.push(`ordered=${ordered} spec independently corroborated=${specSeparate}`);
      return {parsed:{description:'',spec:''},raw:log.join('\n'),layout:true};
    }
    const proposed=preventFieldCrossing({description:mergeRecognizedLines(values.slice(0,-1).map(v=>v.text)),spec:values[values.length-1].text});
    log.push('lines='+values.map(v=>Math.round(v.y)+':'+v.text).join(' / '));
    log.push('verified='+Boolean(proposed.description&&proposed.spec));
    return {parsed:proposed,raw:log.join('\n'),layout:true};
  }
  // V2.4.22: For labels with the first Description value ABOVE its printed
  // Description caption and the next Description value below it, the final
  // one-line Spec appears BEFORE the Spec caption. Prefer verified physical
  // row order to the old fallback which confused row two with Spec.
  function recoverSplitCaptionFields(raw,scan){
    const log=['[V2.4.22 split-caption row assignment]'];
    const lines=safeString(raw).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    const norm=x=>safeString(x).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const src=lines.findIndex(x=>/\bSource\b/i.test(x));
    const d=lines.findIndex((x,i)=>i>src&&/\bDescription\b/i.test(x));
    const sp=lines.findIndex((x,i)=>i>d&&/^\s*(?:[^A-Za-z0-9\s]{0,4}\s*)?Spec\b/i.test(x));
    const part=lines.findIndex((x,i)=>i>sp&&/\bPart\s*No\b/i.test(x));
    if(!(src>=0&&d>src+1&&sp>d+2&&part>sp)){
      log.push('caption sequence not applicable');return {parsed:{description:'',spec:''},raw:log.join('\n')};
    }
    const candidates=(scan?.evidence||[]).filter(e=>e.field==='description'&&e.tsvConf>=85&&norm(e.tsv).length>=4)
      .sort((a,b)=>a.y-b.y).filter((e,i,a)=>i===0||e.y-a[i-1].y>18);
    if(candidates.length!==3){log.push('requires exactly 3 text lines, found '+candidates.length);return {parsed:{description:'',spec:''},raw:log.join('\n')};}
    const delta=(a,b)=>{
      a=norm(a);b=norm(b);if(!a||!b)return 1;
      let row=Array.from({length:b.length+1},(_,i)=>i);
      for(let i=1;i<=a.length;i++){
        const next=[i];for(let j=1;j<=b.length;j++)next[j]=Math.min(next[j-1]+1,row[j]+1,row[j-1]+(a[i-1]===b[j-1]?0:1));row=next;
      }return row[b.length]/Math.max(a.length,b.length);
    };
    const match=(a,b)=>delta(a,b)<=.2||(norm(a).length>=4&&norm(b).endsWith(norm(a)));
    const locations=[];
    for(const e of candidates){
      const last=locations.length?locations[locations.length-1].i:-1;
      const hits=lines.map((value,i)=>({value,i})).filter(x=>x.i>last&&match(e.tsv,x.value))
        .sort((a,b)=>Math.abs(norm(a.value).length-norm(e.tsv).length)-Math.abs(norm(b.value).length-norm(e.tsv).length));
      // Prefer the nearest-length independent full-page line, since a short
      // final Spec (e.g. Mixed) may also occur as part of a longer prior row.
      if(!hits.length){log.push('row match missing y='+Math.round(e.y));return {parsed:{description:'',spec:''},raw:log.join('\n')};}
      locations.push({e,...hits[0]});
    }
    const [a,b,c]=locations;
    // Physical line1 must precede Description heading, line2 and line3 must
    // lie after it; Spec caption must follow all three. No guessed text.
    if(!(src<a.i&&a.i<d&&d<b.i&&b.i<c.i&&c.i<sp&&sp<part)){
      log.push('physical caption order not corroborated');return {parsed:{description:'',spec:''},raw:log.join('\n')};
    }
    const specEvidence=(scan?.evidence||[]).some(x=>x.field==='spec'&&Math.abs(x.y-c.e.y)<18&&x.tsvConf>=85&&match(x.tsv,c.e.tsv));
    if(!specEvidence){log.push('final line lacks independent Spec evidence');return {parsed:{description:'',spec:''},raw:log.join('\n')};}
    // Use a complete full-page row when it agrees with an independent TSV.
    // In noisy OCR originals, use the TSV only if its own confidence is high.
    const pick=x=>delta(x.value,x.e.tsv)<=.12?x.value:x.e.tsv;
    const proposal=preventFieldCrossing({description:mergeRecognizedLines([pick(a),pick(b)]),spec:pick(c)});
    log.push('physical lines='+locations.map(x=>`${Math.round(x.e.y)}:${pick(x)}`).join(' / '));
    log.push('validated='+Boolean(proposal.description&&proposal.spec));
    return {parsed:proposal,raw:log.join('\n')};
  }
  // V2.4.22: fixed physical-label template. Detect a neutral rectangular label,
  // normalize its canvas, then OCR independent Description and Spec bands.
  // Never infer the actual material text from a stored sample/known phrase.
  const FIXED_LABEL_TEMPLATE={description:[.22,.235,.94,.295],spec:[.22,.305,.94,.395]};
  function detectFixedLabel(image){
    const w=image.width,h=image.height,scale=Math.min(1,900/Math.max(w,h));
    const sw=Math.round(w*scale),sh=Math.round(h*scale);
    const c=document.createElement('canvas');c.width=sw;c.height=sh;
    const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(image,0,0,sw,sh);
    const d=x.getImageData(0,0,sw,sh).data;
    const neutral=(xx,yy)=>{const i=(yy*sw+xx)*4,r=d[i],g=d[i+1],b=d[i+2],light=.3*r+.59*g+.11*b;return light>115&&light<248&&Math.max(r,g,b)-Math.min(r,g,b)<38;};
    const rows=[];
    for(let y=Math.round(sh*.2);y<sh*.84;y+=Math.max(5,Math.round(sh*.07))){
      const spans=[];let start=-1,run=0;
      for(let xx=Math.round(sw*.055);xx<Math.round(sw*.95);xx+=2){
        const ok=[-5,0,5].filter(delta=>neutral(xx,Math.max(0,Math.min(sh-1,y+delta)))).length>=2;
        if(ok){if(start<0)start=xx;run++;}else if(start>=0){if(run>=7)spans.push([start,xx]);start=-1;run=0;}
      }
      if(start>=0&&run>=7)spans.push([start,Math.round(sw*.95)]);
      const left=spans.filter(a=>a[0]<sw*.3).map(a=>a[0]);
      const right=spans.filter(a=>a[1]>sw*.7).map(a=>a[1]);
      if(left.length&&right.length){const l=Math.min(...left),r=Math.max(...right);if(r-l>sw*.55)rows.push({y,l,r});}
    }
    if(rows.length<4)return null;
    const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
    const left=median(rows.map(v=>v.l)),right=median(rows.map(v=>v.r));
    if(right-left<sw*.56||right-left>sw*.96)return null;
    // Use the broad, nearly neutral central column to locate paper top/bottom.
    const isPaperY=yy=>{let n=0;for(let xx=Math.round(sw*.39);xx<=Math.round(sw*.65);xx+=9)if(neutral(xx,yy))n++;return n>=Math.max(2,Math.round((sw*.26/9)*.42));};
    const ys=[];for(let y=Math.round(sh*.04);y<Math.round(sh*.97);y+=3)if(isPaperY(y))ys.push(y);
    if(ys.length<sh*.36/3)return null;
    // Ignore isolated pixels by requiring multiple samples around the edge.
    const spans=[];let start=-1,last=-1;
    for(const y of ys){if(start<0)start=y;else if(y-last>18){spans.push([start,last]);start=y;}last=y;}
    if(start>=0)spans.push([start,last]);
    const main=spans.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];
    if(!main||main[1]-main[0]<sh*.55)return null;
    const top=main[0],bottom=main[1];
    const ww=(right-left)/scale,hh=(bottom-top)/scale;
    if(ww<160||hh<230||hh/ww<1.1||hh/ww>3.7)return null;
    return {x:left/scale,y:top/scale,w:ww,h:hh,detectedRows:rows.length};
  }
  function fixedTemplateCrop(image,bounds,area){
    const [x0,y0,x1,y1]=area;
    const width=Math.max(30,Math.round((x1-x0)*bounds.w));
    const height=Math.max(16,Math.round((y1-y0)*bounds.h));
    const c=document.createElement('canvas');c.width=width*2;c.height=height*2;
    c.getContext('2d').drawImage(image,bounds.x+bounds.w*x0,bounds.y+bounds.h*y0,width,height,0,0,c.width,c.height);
    return c;
  }
  function fixedCleanRows(text){
    return safeString(text).split(/\r?\n/).map(v=>v.replace(/^[|\s:;.]+|[|\s:;.]+$/g,'').trim())
      .filter(v=>v.length>=3&&!/^(?:Description|Spec|Part\s*No\.?|Lot\s*No\.?|Source)\s*[:：]?$/i.test(v))
      .filter(v=>!/^[-_=|.\s]+$/.test(v));
  }
  function fixedCompare(a,b){
    const n=v=>safeString(v).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const x=n(a),y=n(b);return x.length>=5&&y.length>=5&&detailLineAgreement(x,y);
  }
  async function recognizeFixedTemplate(worker,photoBlob){
    const image=await imageToBitmap(photoBlob);
    try{
      const bounds=detectFixedLabel(image);
      if(!bounds)return {parsed:{description:'',spec:''},raw:'[V2.4.22 fixed template] label boundary not reliable; manual precision selection available'};
      const out={description:'',spec:''},notes=[];
      for(const field of ['description','spec']){
        const crop=fixedTemplateCrop(image,bounds,FIXED_LABEL_TEMPLATE[field]);
        const read=async(psm,mode)=>{
          await worker.setParameters({tessedit_pageseg_mode:String(psm)});
          const target=mode==='soft'?makeTextStrip(crop,[0,0,crop.width,crop.height],'soft'):crop;
          const r=await worker.recognize(target);
          return {rows:fixedCleanRows(r?.data?.text||''),conf:Number(r?.data?.confidence||0)};
        };
        const a=await read(field==='description'?7:6,'original');
        const b=await read(field==='description'?7:6,'soft');
        const same=a.rows.length===b.rows.length&&a.rows.length>0&&a.rows.every((v,i)=>fixedCompare(v,b.rows[i]));
        const countValid=field==='description'?a.rows.length===1:a.rows.length>=1&&a.rows.length<=3;
        const confidence=Math.min(a.conf,b.conf);
        // Keep text unmodified; verify all rows before combining a multi-line Spec.
        if(same&&countValid&&confidence>=65&&a.rows.every(v=>!/(?:Description|Spec|Part\s*No|Source|NET|Gross)/i.test(v))){
          out[field]=a.rows.join(' ').replace(/\s+([),])/g,'$1');
        }
        notes.push(`${field} rows=${a.rows.length}/${b.rows.length} agree=${same} conf=${Math.round(confidence)} A=${a.rows.join(' / ')} B=${b.rows.join(' / ')} ${out[field]?'accepted':'review'}`);
      }
      return {parsed:preventFieldCrossing(out),raw:`[V2.4.22 fixed template] bounds=${[bounds.x,bounds.y,bounds.w,bounds.h].map(Math.round).join(',')} rows=${bounds.detectedRows}\n${notes.join('\n')}`};
    }finally{await worker.setParameters({tessedit_pageseg_mode:'3'}).catch(()=>{});if(image.close)image.close();}
  }
  // V2.4.22: independently crop each field using a reusable one-time calibration.
  // When positioning is uncertain, do NOT use the old cross-field assignment.
  // V2.4.22: use the calibrated label rectangle when found; otherwise only
  // use captured photo coordinates when framing is reasonably similar.
  // This does NOT attempt arbitrary perspective correction.
  function autoFieldBox(template,image,bounds,field){
    const f=template?.fields?.[field];
    if(!f||!Array.isArray(f.coords)||f.coords.length!==4)return {box:null,reason:'template field missing'};
    const validCoords=c=>Array.isArray(c)&&c.length===4&&c.every(Number.isFinite)&&c[0]>=0&&c[1]>=0&&c[2]<=1&&c[3]<=1&&c[2]-c[0]>=.012&&c[3]-c[1]>=.005;
    const currentAspect=image.width/image.height;
    const photoComparable=Number.isFinite(f.imageAspect)&&Math.abs(currentAspect-f.imageAspect)/f.imageAspect<=.08;
    const makeBox=(ref,c)=>[ref.x+ref.w*c[0],ref.y+ref.h*c[1],ref.x+ref.w*c[2],ref.y+ref.h*c[3]];
    const imageRef={x:0,y:0,w:image.width,h:image.height};
    if(f.mode==='label'&&bounds&&Number.isFinite(f.aspect)&&Math.abs(bounds.w/bounds.h-f.aspect)/f.aspect<=.25&&validCoords(f.coords)){
      return {box:makeBox(bounds,f.coords),reason:'label-aligned'};
    }
    if(photoComparable&&validCoords(f.photoCoords)){
      return {box:makeBox(imageRef,f.photoCoords),reason:'photo-fallback (check framing)'};
    }
    if(f.mode==='photo'&&photoComparable&&validCoords(f.coords)){
      return {box:makeBox(imageRef,f.coords),reason:'photo-calibrated'};
    }
    // Older V2.4.22 label-mode templates lack photoCoords; cannot safely
    // infer an original photo crop from their label-relative coordinates.
    return {box:null,reason:f.mode==='label'&&!f.photoCoords?'legacy label template: recalibrate once':'alignment uncertain: recalibrate using same framing'};
  }
  function cleanAutoText(text){
    const rows=safeString(text).replace(/\r/g,'').split('\n').map(v=>v.trim().replace(/\s+/g,' '))
      .filter(v=>v.length>1&&!/^(?:Description|Spec|Source|Part\s*No|NET|Gross|Container)\s*[:.]?$/i.test(v))
      .filter(v=>!/^[-_|=.,:;\s]+$/.test(v));
    let out='';for(const row of rows){
      const join=out&&/^[a-z]{1,4}\)/.test(row)&&/[A-Za-z]$/.test(out);
      out+=(out&&!join?' ':'')+row;
    }
    return out.replace(/\s+([),])/g,'$1').replace(/\(\s+/g,'(').trim();
  }
  async function recognizeAutoTemplate(worker,blob){
    const image=await imageToBitmap(blob);
    const template=getAutoTemplate();
    const log=['[V2.4.22 independent automatic template]'];
    try{
      const bounds=detectFixedLabel(image);
      log.push('template='+Boolean(template)+' bounds='+(bounds?[bounds.x,bounds.y,bounds.w,bounds.h].map(Math.round).join(','):'unavailable')+' image='+image.width+'x'+image.height);
      if(!template?.fields?.description||!template?.fields?.spec){
        // An uncalibrated field has no proven physical boundary. Do not
        // repeat earlier versions' incorrect automatic cross-field guesses.
        return {parsed:{description:'',spec:''},raw:log.join('\n')+'\nnot calibrated; calibrate two regions once for auto-fill'};
      }
      const out={description:'',spec:''};
      for(const field of ['description','spec']){
        const matched=autoFieldBox(template,image,bounds,field);
        const box=matched.box;
        if(!box){log.push(field+': '+matched.reason+'; no automatic overwrite');continue;}
        const w=box[2]-box[0],h=box[3]-box[1];
        if(w<35||h<16){log.push(field+': crop too small');continue;}
        const crop=document.createElement('canvas');crop.width=Math.min(2400,Math.round(w*2));crop.height=Math.min(1100,Math.round(h*2));
        crop.getContext('2d').drawImage(image,box[0],box[1],w,h,0,0,crop.width,crop.height);
        const results=[];
        for(const mode of ['original','soft']){
          await worker.setParameters({tessedit_pageseg_mode:field==='description'?'6':'6'});
          const target=mode==='original'?crop:makeTextStrip(crop,[0,0,crop.width,crop.height],'soft');
          const result=await worker.recognize(target);
          results.push({text:cleanAutoText(result?.data?.text||''),confidence:Number(result?.data?.confidence||0)});
        }
        const [a,b]=results;
        const equal=fixedCompare(a.text,b.text);
        const valid=v=>v.length>=2&&v.length<250&&!/\b(?:Part\s*No|Gross|Container|NET\s*Weight|Source|Lot\s*No)\b/i.test(v);
        if(equal&&valid(a.text)&&valid(b.text)&&Math.min(a.confidence,b.confidence)>=58){
          // Prefer text with higher OCR confidence, not a hardcoded known label.
          out[field]=a.confidence>=b.confidence?a.text:b.text;
        }
        log.push(`${field} mode=${matched.reason} crop=${box.map(v=>Math.round(v)).join(',')} conf=${Math.round(a.confidence)}/${Math.round(b.confidence)} agreement=${equal} A=${a.text} B=${b.text} ${out[field]?'auto-filled':'review'}`);
      }
      // Physical crops never cross-assign results. Reject large duplicate text.
      if(out.description&&out.spec&&out.description===out.spec){out.description='';out.spec='';log.push('duplicate fields rejected');}
      return {parsed:out,raw:log.join('\n')};
    }finally{await worker.setParameters({tessedit_pageseg_mode:'3'}).catch(()=>{});if(image.close)image.close();}
  }
  // V2.4.22: one final assignment path for Description + Spec.
  // Legacy region heuristics remain in the source for comparison only; they
  // are no longer allowed to overwrite fields in the live OCR flow.
  function assignTemplateRows(raw,scan){
    const trace=['[V2.4.22 unified row assignment]'];
    const norm=v=>safeString(v).toUpperCase().replace(/[^A-Z0-9]/g,'');
    const edit=(a,b)=>{
      a=norm(a);b=norm(b);if(!a||!b)return 1;
      let prev=Array.from({length:b.length+1},(_,i)=>i);
      for(let i=1;i<=a.length;i++){
        const curr=[i];for(let j=1;j<=b.length;j++)curr[j]=Math.min(curr[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=curr;
      }return prev[b.length]/Math.max(a.length,b.length);
    };
    const cleanedRaw=safeString(raw).split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>
      line.replace(/^.*?\bDescription\s*[:：>]?\s*(?=[A-Za-z0-9])/i,'').trim());
    const evidence=(scan?.evidence||[]).filter(e=>e.tsvConf>=84&&(norm(e.tsv).length>=3||/^[a-z]{1,3}\)/.test(safeString(e.tsv)))&&
      !/\b(?:part|gross|container|source|lot|net)\b/i.test(e.tsv)).sort((a,b)=>a.y-b.y);
    const rows=[];
    for(const e of evidence){
      const old=rows.find(r=>Math.abs(r.y-e.y)<24);
      if(!old)rows.push({y:e.y,values:[e],specEvidence:e.field==='spec'});
      else{old.values.push(e);if(e.field==='spec')old.specEvidence=true;}
    }
    if(rows.length<2||rows.length>4){trace.push('unreliable row count '+rows.length);return {parsed:{description:'',spec:''},raw:trace.join('\n')};}
    const chosen=[];
    for(const r of rows){
      const v=r.values.slice().sort((a,b)=>b.tsvConf-a.tsvConf)[0];
      const options=[{t:v.tsv,c:v.tsvConf,kind:'TSV'}];
      for(const e of r.values){
        if(e.first&&e.firstConf>=35)options.push({t:e.first,c:e.firstConf,kind:'cropA'});
        if(e.second&&e.secondConf>=35)options.push({t:e.second,c:e.secondConf,kind:'cropB'});
      }
      // The full image row may be longer than a tight TSV crop. It must be
      // supported by a different independent OCR reading of the SAME row.
      for(const line of cleanedRaw){
        if(/^(?:Description|Spec|Part\s*No|Source|NET|Gross|Container)\b/i.test(line))continue;
        const candidate=line.replace(/^[^A-Za-z0-9(]+/,'').trim();
        const nn=norm(candidate);if(nn.length<4||nn.length>135)continue;
        const corroborated=options.some(o=>{
          const oo=norm(o.t);return oo.length>=3&&(edit(oo,candidate)<=.23||
            (nn.includes(oo)&&oo.length>=nn.length*.42));
        });
        if(corroborated)options.push({t:candidate,c:98,kind:'full-photo corroborated'});
      }
      // Prefer complete corroborated full-image text; otherwise a high-quality
      // TSV line, never speculative letters from a low-confidence crop.
      options.sort((a,b)=>b.c-a.c || norm(b.t).length-norm(a.t).length);
      let selected=options[0];
      // Guard against OCR prefix noise such as '2 Scrap': rely on TSV/crop
      // when this raw prefix is not supported by either independent crop.
      if(selected.kind==='full-photo corroborated'&&/^\d+\s+[A-Za-z]/.test(selected.t)){
        selected=options.find(o=>o.kind==='TSV')||selected;
      }
      chosen.push({y:r.y,text:selected.t,specEvidence:r.specEvidence,kind:selected.kind});
    }
    // Determine actual field boundary from spatial Spec evidence. When only
    // the last row is marked Spec, a short lower-case fragment (e.g. 'al)')
    // belongs to a wrapped previous Spec word, not a one-line specification.
    const specPositions=chosen.map((r,i)=>r.specEvidence?i:-1).filter(i=>i>=0);
    let split=-1;
    if(specPositions.length>=2)split=specPositions[0];
    else if(specPositions.length===1){
      const idx=specPositions[0];
      const tail=chosen[idx].text.trim();
      const fragment=idx>1&&norm(tail).length<=4&&/^[a-z]/.test(tail);
      split=fragment?idx-1:idx;
    }
    if(split<1||split>=chosen.length){
      trace.push('field boundary not supported: '+specPositions.join(','));
      trace.push(chosen.map((r,i)=>`${i+1}@${Math.round(r.y)} ${r.text}`).join(' | '));
      return {parsed:{description:'',spec:''},raw:trace.join('\n')};
    }
    // Require Spec evidence in the last row and a plausible contiguous split.
    if(!chosen[chosen.length-1].specEvidence){trace.push('final spec row not corroborated');return {parsed:{description:'',spec:''},raw:trace.join('\n')};}
    const combine=(part,wrap)=>{
      let out='';
      for(let i=0;i<part.length;i++){
        const piece=part[i].text.trim();
        if(!piece)continue;
        const join=wrap&&i>0&&/^[a-z]{1,4}\)/.test(piece)&&/[A-Za-z]$/.test(out);
        out+=(out&&!join?' ':'')+piece;
      }
      return out.replace(/\s+([),])/g,'$1').replace(/\(\s+/g,'(').trim();
    };
    const proposal={description:combine(chosen.slice(0,split),false),spec:combine(chosen.slice(split),true)};
    const safe=proposal; // Distinct, non-overlapping physical rows; substring overlap is allowed (e.g. Mixed).
    trace.push('split='+split+' of '+chosen.length+' rows');
    trace.push(chosen.map((r,i)=>`${i<split?'Description':'Spec'} @${Math.round(r.y)} (${r.kind}): ${r.text}`).join(' | '));
    trace.push('accepted='+Boolean(safe.description&&safe.spec));
    return {parsed:safe,raw:trace.join('\n')};
  }
  async function recognizeLabel(force){
    if(busy)return;
    if(!draft.photos[0]){toast(t('needLabelPhoto'));return;}
    try{
      setBusy(true);setProgress(t('ocrInitializing'),t('ocrDownload'),5);
      if(!window.Tesseract)throw new Error(t('ocrLibraryMissing'));
      if(!workerPromise){workerPromise=window.Tesseract.createWorker('eng',1,{logger:e=>{
        if(e.status==='recognizing text'&&typeof e.progress==='number')setProgress(t('ocrRecognizing'),t('ocrPercent',{pct:Math.round(e.progress*100)}),15+Math.round(e.progress*62));
      }});}
      const worker=await workerPromise;
      setProgress(t('ocrRecognizing'),t('ocrReadFields'),20);
      const [result,qr]=await Promise.all([worker.recognize(draft.photos[0].blob,{}, {text:true,tsv:true}),decodeQR(draft.photos[0].blob)]);
      const raw=result?.data?.text||'';
      const parsed=ocrParse(raw),qrParsed=qrFields(qr);
      if(qrParsed)Object.assign(parsed,qrParsed);
      else if(qr){const q=ocrParse(qr);Object.keys(q).forEach(k=>{if(!parsed[k])parsed[k]=q[k];});}
      let detailRaw='';
      try{
        setProgress(t('ocrDetailTitle'),t('ocrDetailDesc'),78);
        const auto=await recognizeAutoTemplate(worker,draft.photos[0].blob);
        detailRaw=auto.raw;
        // One authoritative path: two independent physical regions, never
        // the old cross-field row classifier, which repeatedly interchanged fields.
        parsed.description=auto.parsed.description||'';
        parsed.spec=auto.parsed.spec||'';
        if(!qrParsed||!parsed.netKg){
          const priority=await recognizePriorityFields(worker,draft.photos[0].blob,result?.data?.tsv||'',parsed);
          detailRaw+='\n'+priority.raw;
          if(!qrParsed&&priority.parsed.lotNo)parsed.lotNo=priority.parsed.lotNo;
          if(!qrParsed&&priority.parsed.netKg)parsed.netKg=priority.parsed.netKg;
        }
        if(qrParsed)Object.assign(parsed,qrParsed);
      }catch(err){detailRaw+='\n[Unified OCR error] '+String(err?.message||err);parsed.description='';parsed.spec='';}
      readForm();
      for(const [k,v] of Object.entries(parsed)){
        if(!FIELD_KEYS.includes(k)||!v)continue;
        const old=safeString(draft.fields[k]);
        const completesLot=k==='lotNo'&&old&&!old.includes('-')&&v.startsWith(old+'-');
        const detail=k==='description'||k==='spec';
        if((detail&&!old)||(!detail&&(force||!old||completesLot||(qrParsed&&['labelNo','lotNo','partNo','netKg','warehouseNo','location'].includes(k))))){draft.fields[k]=v;form.elements.namedItem(k).value=v;}
      }
      draft.ocrRaw=raw+(qr?`\n\n[QR Code ${qrParsed?'VERIFIED':'RAW'}]\n${qr}`:'')+(detailRaw?`\n\n[Description / Spec 区域复核]\n${detailRaw}`:'');
      $('ocr-raw').textContent=draft.ocrRaw||t('ocrNone');
      const picked=Object.entries(parsed).filter(([k,v])=>v&&FIELD_KEYS.includes(k)).length;
      const confidence=result?.data?.confidence;
      const missing=[['lotNo','Lot No.'],['description','Description'],['spec','Spec']].filter(([k])=>!draft.fields[k]).map(([,v])=>v);
      $('ocr-status').textContent=t('ocrStatusDone',{n:picked,confidence:Number.isFinite(confidence)?t('confidence',{pct:Math.round(confidence)}):''})+(qrParsed?' · QR: Label/Lot/Part/Net/Warehouse/Location ✓':' · QR: —');
      if(missing.length)notice(t('ocrMissing',{fields:missing.join(', ')})+(!qrParsed?'\n'+t('qrUnavailable'):''));
      else if(picked<4)notice(t('ocrFew'));else if(!qrParsed)notice(t('qrUnavailable'));else notice('');
      toast(t('ocrFinished',{n:picked}));
    }catch(err){workerPromise=undefined;notice(t('ocrFailure',{error:err.message}));$('ocr-status').textContent=t('ocrFailureStatus');}
    finally{hideProgress();setBusy(false);}
  }

  async function save(){
    if(busy)return;readForm();
    const count=draft.photos.filter(Boolean).length;
    if(!draft.fields.labelNo){toast(t('needLabelNo'));form.elements.namedItem('labelNo').focus();return;}
    if(!draft.photos[0]||!draft.photos[1]||count<2){toast(t('needTwoPhotos'));notice(t('needTwoNotice'));return;}
    const others=records.filter(r=>r.id!==draft.id&&safeString(r.fields.labelNo)===draft.fields.labelNo);
    if(others.length&&!confirm(t('confirmDuplicate',{label:draft.fields.labelNo,n:others.length})))return;
    draft.updatedAt=new Date().toISOString();
    draft.exportedAt=null;draft.exportedVersion=null;draft.pendingExportAt=null;draft.pendingExportVersion=null;
    try{await putRecord(draft);await reload();$('form-state').textContent=t('savedState');$('btn-delete').hidden=false;toast(t('savedToast',{label:draft.fields.labelNo,n:count}));notice('');}
    catch(err){notice(t('saveFail',{error:err.message}));}
  }
  async function deleteCurrent(){
    if(!records.some(r=>r.id===draft.id))return;
    if(!confirm(t('confirmDelete',{label:draft.fields.labelNo})))return;
    await removeRecord(draft.id);newDraft();await reload();toast(t('deletedToast'));
  }
  function excelTheme(cell,isHeader=false){cell.alignment={vertical:'middle',wrapText:true};if(isHeader){cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF1D4266'}};cell.font={bold:true,color:{argb:'FFFFFFFF'},size:10};}else{cell.font={color:{argb:'FF1E3651'},size:10};}}
  function numOrEmpty(value){return value!=='' && value!==null && Number.isFinite(Number(value))?Number(value):safeString(value);}
  // One record per row. The first 3 columns are reserved for inline photos;
  // the data fields begin in column D (Label No.).
  // One record per row. Photo placeholders belong to Excel columns A:C;
  // the eight visible fields begin at D; other legacy fields are not exported.
  function sheetRows(){return records.map(r=>{const f=r.fields;return [
    safeString(f.labelNo),safeString(f.lotNo),safeString(f.warehouseNo),safeString(f.location),safeString(f.description),safeString(f.spec),safeString(f.partNo),numOrEmpty(f.netKg)
  ];});}
  async function imageForExcel(blob){
    // Use moderately compressed, high-enough resolution photos. Their displayed
    // dimensions in Excel are small, but recipients can still enlarge them.
    const image=await imageToBitmap(blob);
    try{
      const maxEdge=1000;
      const factor=Math.min(1,maxEdge/Math.max(image.width,image.height));
      const w=Math.max(1,Math.round(image.width*factor));
      const h=Math.max(1,Math.round(image.height*factor));
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d',{alpha:false});
      ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(image,0,0,w,h);
      return {base64:canvas.toDataURL('image/jpeg',0.80),width:w,height:h};
    }finally{if(image.close)image.close();}
  }
  function download(blob,fileName){const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=fileName;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),20000);}
  const timestamp=()=>new Date().toISOString().slice(0,10);

  async function exportExcel(mode='xlsx'){
    const share = mode==='share';
    if(busy)return;
    if(!records.length){toast(t('noExcelRecords'));return;}
    if(!window.ExcelJS){notice(t('excelMissing'));return;}
    if(share&&!window.JSZip){notice(t('zipMissing'));return;}
    const exportSnapshot=records.map(r=>({id:r.id,updatedAt:r.updatedAt}));
    let pendingRegistered=false;
    try{
      setBusy(true);setProgress(t('excelTitle'),t('excelBuilding'),3);
      const wb=new window.ExcelJS.Workbook();
      wb.creator='Label Photo Register';wb.created=new Date();
      // Intentionally ONE worksheet: all photos and information stay in the same row.
      const sheet=wb.addWorksheet('Label Records',{views:[{state:'frozen',ySplit:3}]});
      const headers=[
        'Photo 1','Photo 2','Photo 3',
        'Label No.','Lot No.','Warehouse No.','Storage Location','Description','Spec','Part No.','Net (KG)'
      ];
      // Excel column widths 15 ≈ 110px; the image remains within a 1.03-inch square.
      const widths=[15,15,15,16,19,20,23,44,39,23,16];
      sheet.columns=headers.map((_,i)=>({key:`c${i}`,width:widths[i]}));
      sheet.mergeCells(1,1,1,headers.length);
      const title=sheet.getCell('A1');title.value='LABEL PHOTO REGISTER  |  PHOTOS + DETAILS';
      title.font={bold:true,color:{argb:'FFFFFFFF'},size:17};
      title.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF142D49'}};
      title.alignment={vertical:'middle',horizontal:'left',indent:1};
      sheet.getRow(1).height=37;
      sheet.mergeCells(2,1,2,headers.length);
      const subtitle=sheet.getCell('A2');
      subtitle.value=`Total Labels: ${records.length}   •   Photos 1–3 appear before Label No.   •   Exported: ${new Date().toLocaleString('en-MY')}`;
      subtitle.font={size:10,color:{argb:'FF58718B'}};subtitle.alignment={vertical:'middle',indent:1};
      sheet.getRow(2).height=23;
      const head=sheet.getRow(3);head.values=[,...headers];head.height=31;
      head.eachCell(c=>excelTheme(c,true));
      sheet.getRow(3).alignment={vertical:'middle',horizontal:'center',wrapText:true};
      const rows=sheetRows();
      rows.forEach((data,i)=>{
        const rowIndex=i+4;
        const wsRow=sheet.getRow(rowIndex);
        // Three blank photo cells (A:C), then Label No. begins at D.
        wsRow.values=[,'','','',...data];
        wsRow.height=74.16; // Excel points: 1.03 inch = 74.16 pt ≈ 99px
        wsRow.eachCell({includeEmpty:true},(c,col)=>{
          excelTheme(c);
          c.alignment={vertical:'middle',wrapText:true,horizontal:col<=3?'center':'left'};
          if(i%2===1)c.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF3F7FB'}};
          if(col<=3)c.border={top:{style:'hair',color:{argb:'FFD6E3F0'}},bottom:{style:'hair',color:{argb:'FFD6E3F0'}},left:{style:'hair',color:{argb:'FFD6E3F0'}},right:{style:'hair',color:{argb:'FFD6E3F0'}}};
          if([4,5,6,7,10].includes(col))c.numFmt='@'; // keep IDs and warehouse/location codes as text
          if(col===11&&typeof c.value==='number')c.numFmt='0.000';
        });
        const label=wsRow.getCell(4);
        label.font={bold:true,color:{argb:'FF135FAD'},size:11};
        if(!records[i].photos[2]){
          wsRow.getCell(3).value='—';
          wsRow.getCell(3).font={size:10,color:{argb:'FF9AAABC'}};
        }
      });
      sheet.autoFilter={from:{row:3,column:1},to:{row:3,column:headers.length}};
      sheet.pageSetup={orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0};
      // Embed photos directly INTO A, B, C of the same row as each Label No.
      // Excel images are anchored to cells and preserve their aspect ratio.
      const colWidthPx=110; // Approximate rendered width of photo columns, each width 15.
      const rowHeightPx=74.16*4/3; // 1.03 inches at 96 pixels/inch.
      const maxPhotoW=98,maxPhotoH=98; // 1.03-inch square bounding box; preserve image aspect ratio.
      for(let i=0;i<records.length;i++){
        const r=records[i],rowIndex=i+4;
        setProgress(t('excelPhotoTitle'),t('excelPhotoDetail',{label:safeString(r.fields.labelNo),i:i+1,total:records.length}),10+Math.round(78*i/records.length));
        for(let j=0;j<3;j++){
          const p=r.photos[j];if(!p||!p.blob)continue;
          const img=await imageForExcel(p.blob);
          const fit=Math.min(maxPhotoW/img.width,maxPhotoH/img.height);
          const width=Math.max(1,Math.round(img.width*fit));
          const height=Math.max(1,Math.round(img.height*fit));
          const x=(colWidthPx-width)/2/colWidthPx;
          const y=(rowHeightPx-height)/2/rowHeightPx;
          const imageId=wb.addImage({base64:img.base64,extension:'jpeg'});
          // tl uses zero-based columns and rows; ext is a pixel-based thumbnail.
          sheet.addImage(imageId,{
            tl:{col:j+x,row:rowIndex-1+y},
            ext:{width,height},
            editAs:'oneCell'
          });
        }
      }
      setProgress(t('excelWrapping'),t('excelWrappingDesc'),92);
      const buffer=await wb.xlsx.writeBuffer();
      if(!share){
        // On iOS installed PWAs a download may suspend the page immediately.
        // Commit the awaiting-confirmation state first; NEVER mark records exported automatically.
        await registerPendingExport(exportSnapshot);
        pendingRegistered=true;
        download(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),`Label_Photos_Inline_${timestamp()}.xlsx`);
        toast(t('excelDone',{n:exportSnapshot.length}));
      }else{
        setProgress(t('excelSharePackaging'),t('excelSharePackageDetail'),94);
        const files=['Create_Shareable_Excel.vbs','LabelPhotoZoom.bas','README_Shareable_Excel.txt'];
        const zip=new window.JSZip();
        zip.file('Label_Photos_Data.xlsx',buffer);
        for(const fileName of files){
          const res=await fetch('./'+fileName,{cache:'no-store'});
          if(!res.ok)throw new Error(t('excelShareMissing')+' '+fileName);
          zip.file(fileName,await res.arrayBuffer());
        }
        const zipBlob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:5}});
        await registerPendingExport(exportSnapshot);
        pendingRegistered=true;
        download(zipBlob,`Label_Photos_Share_Package_${timestamp()}.zip`);
        toast(t('excelShareDone'));
      }
    }catch(e){notice(t('excelFail',{error:e.message}));}
    finally{hideProgress();setBusy(false);}
  }

  function fileSegment(str){return safeString(str).replace(/[^\w\-]/g,'_').slice(0,40)||'unknown';}
  function escCsv(v){const s=safeString(v);return /[",\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;}
  async function exportZip(){
    if(busy)return;if(!records.length){toast(t('noBackupRecords'));return;}
    if(!window.JSZip){notice(t('zipMissing'));return;}
    try{
      setBusy(true);setProgress(t('zipTitle'),t('zipDescription'),5);
      const zip=new window.JSZip();const manifest={app:'TMC Label Photo Register',version:'1.0',exportedAt:new Date().toISOString(),records:[]};
      for(let i=0;i<records.length;i++){
        const rec=records[i],clone={id:rec.id,fields:rec.fields,createdAt:rec.createdAt,updatedAt:rec.updatedAt,ocrRaw:rec.ocrRaw||'',exportedAt:rec.exportedAt||null,exportedVersion:rec.exportedVersion||null,pendingExportAt:rec.pendingExportAt||null,pendingExportVersion:rec.pendingExportVersion||null,photos:[null,null,null]};
        for(let j=0;j<3;j++){
          const p=rec.photos[j];if(!p)continue;
          const path=`photos/${String(i+1).padStart(4,'0')}_${fileSegment(rec.fields.labelNo)}/photo_${j+1}.jpg`;
          zip.file(path,p.blob);clone.photos[j]={path,name:p.name,takenAt:p.takenAt||''};
        }
        manifest.records.push(clone);
        setProgress(t('zipTitle'),t('zipProgress',{label:rec.fields.labelNo,i:i+1,total:records.length}),8+Math.round(35*(i+1)/records.length));
      }
      zip.file('records.json',JSON.stringify(manifest,null,2));
      // CSV can't contain inline photos; use relative filenames that match the ZIP photos.
      const csvHeaders=['Photo 1','Photo 2','Photo 3','Label No.','Lot No.','Warehouse No.','Storage Location','Description','Spec','Part No.','Net (KG)'];
      const csvRows=records.map((rec,i)=>[
        ...[0,1,2].map(j=>rec.photos[j]?`photos/${String(i+1).padStart(4,'0')}_${fileSegment(rec.fields.labelNo)}/photo_${j+1}.jpg`:''),
        ...sheetRows()[i]
      ]);
      zip.file('label_records.csv','\uFEFF'+[csvHeaders.map(escCsv).join(','),...csvRows.map(r=>r.map(escCsv).join(','))].join('\r\n'));
      const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:4}},meta=>setProgress(t('zipCompress'),t('zipPercent',{pct:Math.round(meta.percent)}),43+Math.round(meta.percent*.55)));
      download(blob,`TMC_Label_Backup_${timestamp()}.zip`);toast(t('zipDone'));
    }catch(e){notice(t('zipFail',{error:e.message}));}
    finally{hideProgress();setBusy(false);}
  }
  async function importZip(file){
    if(!file||busy)return;
    if(!window.JSZip){notice(t('zipMissing'));return;}
    try{
      setBusy(true);setProgress(t('importTitle'),t('importChecking'),5);
      const zip=await window.JSZip.loadAsync(file);const meta=zip.file('records.json');if(!meta)throw new Error(t('errNoManifest'));
      const manifest=JSON.parse(await meta.async('string'));
      if(manifest.app!=='TMC Label Photo Register'||!Array.isArray(manifest.records))throw new Error(t('errBadBackup'));
      if(!confirm(t('importConfirm',{n:manifest.records.length})))return;
      for(let i=0;i<manifest.records.length;i++){
        const m=manifest.records[i];const r={id:m.id||freshRecord().id,fields:{...freshRecord().fields,...m.fields},photos:[null,null,null],createdAt:m.createdAt||new Date().toISOString(),updatedAt:m.updatedAt||new Date().toISOString(),ocrRaw:m.ocrRaw||'',exportedAt:m.exportedAt||null,exportedVersion:m.exportedVersion||null,pendingExportAt:m.pendingExportAt||null,pendingExportVersion:m.pendingExportVersion||null};
        for(let j=0;j<3;j++){
          const p=m.photos&&m.photos[j];if(!p)continue;
          if(!p.path||p.path.includes('..')||p.path.startsWith('/'))throw new Error(t('errInvalidPhotoPath'));
          const f=zip.file(p.path);if(!f)throw new Error(t('errMissingPhoto',{path:p.path}));
          const blob=await f.async('blob');r.photos[j]={blob:new Blob([blob],{type:'image/jpeg'}),name:p.name||`photo_${j+1}.jpg`,takenAt:p.takenAt||''};
        }
        await putRecord(r);setProgress(t('importRestoring'),`${i+1} / ${manifest.records.length}`,10+Math.round(88*(i+1)/manifest.records.length));
      }
      await reload();newDraft();toast(t('importDone',{n:manifest.records.length}));notice('');
    }catch(err){notice(t('importFail',{error:err.message}));}
    finally{hideProgress();setBusy(false);$('zip-import-input').value='';}
  }
  function addDeleteButton(){const b=document.createElement('button');b.type='button';b.id='btn-delete';b.className='button button-outline';b.textContent=t('deleteButton');b.dataset.i18n='deleteButton';b.hidden=true;b.style.color='#aa4343';$('btn-clear').before(b);b.addEventListener('click',()=>deleteCurrent().catch(e=>notice(e.message)));}
  async function start(){
    addDeleteButton();setupPrecision();applyLanguage();loadToForm();
    $('language-select').addEventListener('change', e => setLanguage(e.target.value));
    document.querySelectorAll('[data-photo-action]').forEach(b=>b.addEventListener('click',()=>{
      const slot=Number(b.dataset.slot),action=b.dataset.photoAction;
      if(action==='remove'){if(busy)return;draft.photos[slot]=null; if(slot===0){draft.ocrRaw='';$('ocr-raw').textContent=t('ocrNoText');$('ocr-status').textContent=t('ocrAfterRemove');}renderPhotos();return;}
      chosenSlot=slot;const input=action==='camera'?$('camera-input'):$('picker-input');input.value='';input.click();
    }));
    for(const input of [$('camera-input'),$('picker-input')])input.addEventListener('change',e=>{if(e.target.files&&e.target.files[0])setPhoto(chosenSlot,e.target.files[0]);});
    form.addEventListener('submit',event=>{event.preventDefault();save();});
    $('btn-new').addEventListener('click',newDraft);$('btn-side-new').addEventListener('click',newDraft);$('btn-clear').addEventListener('click',newDraft);
    $('btn-ocr').addEventListener('click',()=>recognizeLabel(true));
    $('btn-excel-share').addEventListener('click',()=>exportExcel('share'));
    $('btn-mark-exported').addEventListener('click',confirmExported);$('btn-delete-exported').addEventListener('click',deleteExported);
    $('btn-excel').addEventListener('click',()=>exportExcel('xlsx'));$('btn-zip').addEventListener('click',exportZip);$('btn-import').addEventListener('click',()=>$('zip-import-input').click());$('zip-import-input').addEventListener('change',e=>{if(e.target.files?.[0])importZip(e.target.files[0]);});
    $('search-records').addEventListener('input',renderList);
    try{db=await dbOpen();await reload();}catch(err){notice(t('errLocalStorage',{error:err.message}));}
    if(location.protocol==='file:')notice(t('warningFile'));
    if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js?v=2.4.21').catch(()=>{});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();

// V2.4.22: OCR raw text viewing only. Do not alter recognition or persistence.
(function(){
  'use strict';
  function init(){
    const detail=document.getElementById('ocr-details');
    const raw=document.getElementById('ocr-raw');
    const expand=document.getElementById('ocr-expand');
    const full=document.getElementById('ocr-fullscreen');
    const panel=document.getElementById('ocr-fullscreen-panel');
    const panelText=document.getElementById('ocr-fullscreen-text');
    const close=document.getElementById('ocr-fullscreen-close');
    if(!detail||!raw||!expand||!full||!panel||!panelText||!close)return;
    const languages={
      zh:['展开全文','收起全文','全屏查看','复制原文','关闭','识别原文','已复制','复制失败，请长按文字选择复制'],
      en:['Expand all','Collapse','Full screen','Copy text','Close','Raw OCR text','Copied','Copy failed. Select and copy the text manually.'],
      ms:['Papar semua','Runtuhkan','Skrin penuh','Salin teks','Tutup','Teks OCR asal','Disalin','Gagal menyalin. Pilih dan salin teks secara manual.']
    };
    const current=()=>languages[document.getElementById('language-select')?.value]||languages.zh;
    const copyButtons=[document.getElementById('ocr-copy'),document.getElementById('ocr-fullscreen-copy')];
    function updateLabels(){
      const l=current();expand.textContent=detail.classList.contains('ocr-raw-expanded')?l[1]:l[0];
      full.textContent=l[2];copyButtons.forEach(b=>{if(b)b.textContent=l[3]});close.textContent=l[4];
      document.getElementById('ocr-fullscreen-title').textContent=l[5];
    }
    function toggleExpanded(){
      detail.classList.toggle('ocr-raw-expanded');
      expand.setAttribute('aria-expanded',String(detail.classList.contains('ocr-raw-expanded')));
      updateLabels();
    }
    const clearFlash=btn=>{btn.textContent=current()[3]};
    async function copyOCR(button){
      const text=raw.textContent||'';
      if(!text)return;
      let ok=false;
      try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);ok=true;}}catch(_){}
      if(!ok){
        try{const helper=document.createElement('textarea');helper.value=text;helper.setAttribute('readonly','');helper.style.cssText='position:fixed;left:-9999px;top:0;';document.body.appendChild(helper);helper.focus();helper.select();ok=document.execCommand('copy');helper.remove();}catch(_){}
      }
      button.textContent=ok?current()[6]:current()[7];
      setTimeout(()=>clearFlash(button),1800);
    }
    const priorFocus={current:null};
    function closePanel(){panel.hidden=true;document.body.classList.remove('ocr-fullscreen-open');if(priorFocus.current)priorFocus.current.focus();}
    expand.addEventListener('click',toggleExpanded);
    full.addEventListener('click',()=>{priorFocus.current=document.activeElement;panelText.textContent=raw.textContent||'';panel.hidden=false;document.body.classList.add('ocr-fullscreen-open');close.focus();});
    close.addEventListener('click',closePanel);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden)closePanel();});
    for(const btn of copyButtons)if(btn)btn.addEventListener('click',()=>copyOCR(btn));
    document.getElementById('language-select')?.addEventListener('change',updateLabels);
    updateLabels();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
