// FILE: src/api/reports.js
import API from "./axios";

export const getUploadReports = async ({
  page = 1,
  pageSize = 100,
  search = '',
  status = '',
  category = '',
  dosage_form = '',
  prescription = '',
  prescription_not = '',
  dtn = null,
  entry_type = '',  
  manufacturer = '',
  lto_company = '',
  brand_name = '',
  generic_name = '',
  app_status = '',
  app_type = '',
  processing_type = '',
  // ✅ Supply chain params
  manufacturer_country = '',
  trader = '',
  trader_country = '',
  importer = '',
  importer_country = '',
  distributor = '',
  distributor_country = '',
  repacker = '',
  repacker_country = '',

  type_doc_released = '',
  date_released_from = '',
  date_released_to = '',
  date_received_cent_from = '',
  date_received_cent_to = '',
  user_uploader = '',
  date_excel_upload_from = '',
  date_excel_upload_to = '',
  null_date_released = false,      
  null_date_received_cent = false, 
  dtns = '',  
  sortBy = 'DB_DATE_EXCEL_UPLOAD',
  sortOrder = 'desc',
}) => {
  const params = {
    page,
    page_size: pageSize,
  };

  if (search) params.search = search;
  if (status) params.status = status;
  if (category) params.category = category;
  if (dosage_form) params.dosage_form = dosage_form;
  if (prescription) params.prescription = prescription;
  if (prescription_not) params.prescription_not = prescription_not;
  if (dtn) params.dtn = dtn;
  if (entry_type) params.entry_type = entry_type; 
  if (manufacturer) params.manufacturer = manufacturer;
  if (lto_company) params.lto_company = lto_company;
  if (brand_name) params.brand_name = brand_name;
  if (generic_name) params.generic_name = generic_name;
  if (app_status) params.app_status = app_status;
  if (app_type) params.app_type = app_type;
  if (processing_type) params.processing_type = processing_type;
  // ✅ Supply chain
  if (manufacturer_country) params.manufacturer_country = manufacturer_country;
  if (trader) params.trader = trader;
  if (trader_country) params.trader_country = trader_country;
  if (importer) params.importer = importer;
  if (importer_country) params.importer_country = importer_country;
  if (distributor) params.distributor = distributor;
  if (distributor_country) params.distributor_country = distributor_country;
  if (repacker) params.repacker = repacker;
  if (repacker_country) params.repacker_country = repacker_country;
  if (type_doc_released) params.type_doc_released = type_doc_released;
  if (date_released_from) params.date_released_from = date_released_from;
  if (date_released_to) params.date_released_to = date_released_to;
  if (date_received_cent_from) params.date_received_cent_from = date_received_cent_from;
  if (date_received_cent_to) params.date_received_cent_to = date_received_cent_to;
  if (user_uploader) params.user_uploader = user_uploader;
  if (date_excel_upload_from) params.date_excel_upload_from = date_excel_upload_from;
  if (date_excel_upload_to) params.date_excel_upload_to = date_excel_upload_to;
  if (null_date_released) params.null_date_released = 'true';
  if (null_date_received_cent) params.null_date_received_cent = 'true';
  if (dtns) params.dtns = dtns; 
  if (sortBy && sortBy.trim() !== '') {
    params.sort_by = sortBy;
    params.sort_order = sortOrder;
  }

  console.log("📡 AXIOS PARAMS (final, right before request):", params);
  const response = await API.get("/main-db/", { params });
  return response.data;
};

// ✅ Fetch unique application types with counts
export const getAppTypes = async (status = null, processingType = null, prescription = null, appStatus = null) => {
  const params = {};
  if (status) params.status = status;
  if (processingType !== null) params.processing_type = processingType;
  if (prescription !== null) params.prescription = prescription === "" ? "__EMPTY__" : prescription;
  if (appStatus !== null) params.app_status = appStatus === "" ? "__EMPTY__" : appStatus;

  const response = await API.get("/main-db/app-types", { params });
  return response.data.app_types;
};

export const getProcessingTypes = async (
  status = null,
  appType = null,
  prescription = null,
  appStatus = null
) => {
  const params = {};
  if (status) params.status = status;
  if (appType !== null) params.app_type = appType === "" ? "__EMPTY__" : appType;
  if (prescription !== null) params.prescription = prescription === "" ? "__EMPTY__" : prescription;
  if (appStatus !== null) params.app_status = appStatus === "" ? "__EMPTY__" : appStatus;

  const response = await API.get("/main-db/processing-types", { params });
  return response.data.processing_types;
};

export const uploadExcelFile = async (file, username = 'system', onProgress = null) => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await API.post(
    `/main-db/upload-excel?username=${username}`,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percent);
        }
      },
    }
  );

  return response.data;
};

// ✅ Fetch unique prescription types with counts
export const getPrescriptionTypes = async (
  status = null,
  appType = null,
  processingType = null,
  appStatus = null
) => {
  const params = {};
  if (status) params.status = status;
  if (appType !== null) {
    params.app_type = appType === "" ? "__EMPTY__" : appType;
  }
  if (processingType !== null) {
    params.processing_type = processingType;
  }
  if (appStatus !== null) {
    params.app_status = appStatus === "" ? "__EMPTY__" : appStatus;
  }

  const response = await API.get("/main-db/prescription-types", { params });
  return response.data.prescription_types;
};

// ✅ Fetch unique app status types with counts
export const getAppStatusTypes = async (
  status = null,
  appType = null,
  prescription = null,
  processingType = null
) => {
  const params = {};
  if (status) params.status = status;
  if (appType !== null) {
    params.app_type = appType === "" ? "__EMPTY__" : appType;
  }
  if (prescription !== null) {
    params.prescription = prescription === "" ? "__EMPTY__" : prescription;
  }
  if (processingType !== null) {
    params.processing_type = processingType;
  }

  const response = await API.get("/main-db/app-status-types", { params });
  return response.data.app_status_types;
};

// ✅ Fetch unique establishment categories with counts
export const getEstablishmentCategories = async (
  status = null,
  appType = null,
  prescription = null,
  appStatus = null
) => {
  const params = {};
  if (status) params.status = status;
  if (appType !== null) params.app_type = appType === "" ? "__EMPTY__" : appType;
  if (prescription !== null) params.prescription = prescription === "" ? "__EMPTY__" : prescription;
  if (appStatus !== null) params.app_status = appStatus === "" ? "__EMPTY__" : appStatus;

  const response = await API.get("/main-db/establishment-categories", { params });
  return response.data.categories;
};

// ✅ Fetch unique entry types with counts
export const getEntryTypes = async (status = null) => {
  const params = {};
  if (status) params.status = status;

  const response = await API.get("/main-db/entry-types", { params });
  return response.data.entry_types;
};

export const downloadTemplate = async () => {
  const response = await API.get('/main-db/download-template', {
    responseType: 'blob',
  });

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'main_db_template.xlsx');
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export const getExportColumns = async () => {
  const response = await API.get("/main-db/export-columns");
  return response.data.columns;
};

// ✅ Export filtered records to Excel — now includes supply chain params
// ✅ Export filtered records to Excel — now includes supply chain params + column selection
export const exportFilteredRecords = async ({
  search = '',
  status = '',
  category = '',
  dosage_form = '',
  prescription = '',
  prescription_not = '',
  dtn = null,
  dtns = '',
  manufacturer = '',
  lto_company = '',
  brand_name = '',
  generic_name = '',
  app_status = '',
  app_type = '',
  processing_type = '',
  entry_type = '',
  manufacturer_country = '',
  trader = '',
  trader_country = '',
  importer = '',
  importer_country = '',
  distributor = '',
  distributor_country = '',
  repacker = '',
  repacker_country = '',
  type_doc_released = '',
  date_released_from = '',
  date_released_to = '',
  date_received_cent_from = '',
  date_received_cent_to = '',
  user_uploader = '',
  date_excel_upload_from = '',
  date_excel_upload_to = '',
  null_date_released = false,     
  null_date_received_cent = false,
  columns = null,   
}) => {
  const params = {};

  if (search) params.search = search;
  if (status) params.status = status;
  if (category) params.category = category;
  if (dosage_form) params.dosage_form = dosage_form;
  if (prescription) params.prescription = prescription;
  if (prescription_not) params.prescription_not = prescription_not;
  if (dtn) params.dtn = dtn;
  if (dtns) params.dtns = dtns;
  if (entry_type) params.entry_type = entry_type; 
  if (manufacturer) params.manufacturer = manufacturer;
  if (lto_company) params.lto_company = lto_company;
  if (brand_name) params.brand_name = brand_name;
  if (generic_name) params.generic_name = generic_name;
  if (app_status) params.app_status = app_status;
  if (app_type) params.app_type = app_type;
  if (processing_type) params.processing_type = processing_type;
  if (entry_type) params.entry_type = entry_type;
  if (manufacturer_country) params.manufacturer_country = manufacturer_country;
  if (trader) params.trader = trader;
  if (trader_country) params.trader_country = trader_country;
  if (importer) params.importer = importer;
  if (importer_country) params.importer_country = importer_country;
  if (distributor) params.distributor = distributor;
  if (distributor_country) params.distributor_country = distributor_country;
  if (repacker) params.repacker = repacker;
  if (repacker_country) params.repacker_country = repacker_country;
  if (type_doc_released) params.type_doc_released = type_doc_released;
  if (date_released_from) params.date_released_from = date_released_from;
  if (date_released_to) params.date_released_to = date_released_to;
  if (date_received_cent_from) params.date_received_cent_from = date_received_cent_from;
  if (date_received_cent_to) params.date_received_cent_to = date_received_cent_to;
  if (user_uploader) params.user_uploader = user_uploader;
  if (date_excel_upload_from) params.date_excel_upload_from = date_excel_upload_from;
  if (date_excel_upload_to) params.date_excel_upload_to = date_excel_upload_to;
  if (null_date_released) params.null_date_released = 'true';      
  if (null_date_received_cent) params.null_date_received_cent = 'true';
  if (columns && columns.length > 0) params.columns = columns.join(',');

  const response = await API.get('/main-db/export-filtered', {
    params,
    responseType: 'blob',
  });

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;

  const contentDisposition = response.headers['content-disposition'];
  let filename = 'main_db_export.xlsx';
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1];
    }
  }

  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

// ✅ Fetch application logs for a specific record
export const getApplicationLogs = async (mainId, page = 1, pageSize = 50) => {
  const params = { page, page_size: pageSize };
  const response = await API.get(`/main-db/logs/${mainId}`, { params });
  return response.data;
};

export const updateUploadReport = async (id, data) => {
  try {
    const response = await API.put(`/main-db/${id}`, data);
    return response.data;
  } catch (error) {
    console.error(`❌ Error updating record ${id}:`, error);
    const errorMessage = error.response?.data?.detail || error.message || "Failed to update record";
    throw new Error(errorMessage);
  }
};

export const getUploadReport = async (id) => {
  const response = await API.get(`/main-db/${id}`);
  return response.data;
};


// Generate the CPR PDF preview for a record
export const previewCpr = async (id, data, signal) => {
  const response = await API.post(`/main-db/${id}/cpr-preview`, data, {
    responseType: "blob",
    signal,
  });
  return response.data;
};