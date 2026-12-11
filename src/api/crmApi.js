import axiosClient from "./axiosClient";
import { collectPaginatedResults } from "../utils/collectPaginatedResults";

const CRM_ADMIN_BASE = "/admin/crm";
const PUBLIC_CATALOG_BASE = "/public";

function normalizeList(data) {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.results)) {
    return data.results;
  }

  return [];
}

export async function getCRMSummary(params = {}) {
  const response = await axiosClient.get(`${CRM_ADMIN_BASE}/summary/`, {
    params,
  });

  return response.data;
}

export async function getCRMCommercialReport(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/reports/commercial/`,
    {
      params,
    },
  );

  return response.data;
}

export async function getCRMActivityReport(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/reports/activities/`,
    {
      params,
    },
  );

  return response.data;
}

export async function getCRMEditorialReport(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/reports/editorials/`,
    {
      params,
    },
  );

  return response.data;
}

export async function getCRMSchoolReport(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/reports/schools/`,
    {
      params,
    },
  );

  return response.data;
}

export async function getCRMOpportunityReport(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/reports/opportunities/`,
    {
      params,
    },
  );

  return response.data;
}

export async function exportCRMReports(params = {}) {
  return axiosClient.get(
    `${CRM_ADMIN_BASE}/reports/export/`,
    {
      params,
      responseType: "blob",
    },
  );
}

export async function getCRMSchools(params = {}) {
  const response = await axiosClient.get(`${CRM_ADMIN_BASE}/schools/`, {
    params,
  });

  return response.data;
}

// Recupera todas las páginas para selectores, sin truncar la cartera visible.
// Las tablas siguen usando getCRMSchools con paginación normal.
export async function getAllCRMSchools(params = {}) {
  return collectPaginatedResults(getCRMSchools, params, {
    pageSize: 100,
  });
}

export async function getCRMSchool(schoolId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/`,
  );

  return response.data;
}

export async function getCRMSchoolLocationOptions(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/location-options/`,
    {
      params,
    },
  );

  return response.data;
}

export async function createCRMSchool(payload) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/`,
    payload,
  );

  return response.data;
}

export async function updateCRMSchool(schoolId, payload) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/`,
    payload,
  );

  return response.data;
}

export async function assignCRMSchoolPortfolio(payload) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/assign-portfolio/`,
    payload,
  );

  return response.data;
}

export async function getCRMSchoolImports() {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/school-imports/`,
  );

  return normalizeList(response.data);
}

export async function previewCRMSchoolImport(file, populationYear) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("population_year", populationYear);

  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/school-imports/preview/`,
    formData,
  );

  return response.data;
}

export async function confirmCRMSchoolImport(importId) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/school-imports/${importId}/confirm/`,
  );

  return response.data;
}


export async function getCRMCommercialTeams(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/commercial-teams/`,
    {
      params,
    },
  );

  return normalizeList(response.data);
}

export async function createCRMCommercialTeam(payload) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/commercial-teams/`,
    payload,
  );

  return response.data;
}

export async function updateCRMCommercialTeam(teamId, payload) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/commercial-teams/${teamId}/`,
    payload,
  );

  return response.data;
}

export async function getCRMCommercialTeamEligibleMembers() {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/commercial-teams/eligible-members/`,
  );

  return response.data;
}

export async function getCRMSchoolEducationalServices(schoolId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/educational-services/`,
  );

  return response.data;
}

export async function createCRMSchoolEducationalService(
  schoolId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/educational-services/`,
    payload,
  );

  return response.data;
}

export async function updateCRMSchoolEducationalService(
  schoolId,
  serviceId,
  payload,
) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/educational-services/${serviceId}/`,
    payload,
  );

  return response.data;
}

export async function getCRMSchoolPopulation(
  schoolId,
  serviceId,
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/educational-services/${serviceId}/population/`,
  );

  return response.data;
}

export async function createCRMSchoolPopulation(
  schoolId,
  serviceId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/educational-services/${serviceId}/population/`,
    payload,
  );

  return response.data;
}

export async function updateCRMSchoolInstitutionalPopulation(
  schoolId,
  payload,
) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/institutional-population/`,
    payload,
  );

  return response.data;
}

export async function updateCRMSchoolCommercialProfile(
  schoolId,
  payload,
) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/commercial-profile/`,
    payload,
  );

  return response.data;
}

export async function getCRMSchoolContacts(schoolId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/contacts/`,
  );

  return response.data;
}

export async function createCRMSchoolContact(
  schoolId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/contacts/`,
    payload,
  );

  return response.data;
}

export async function updateCRMSchoolContact(
  schoolId,
  contactId,
  payload,
) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/contacts/${contactId}/`,
    payload,
  );

  return response.data;
}

export async function getCRMMarketEditorials(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/editorials/`,
    {
      params,
    },
  );

  return normalizeList(response.data);
}

export async function createCRMMarketEditorial(payload) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/editorials/`,
    payload,
  );

  return response.data;
}


export async function getCRMSchoolEditorialUsages(schoolId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/editorial-usages/`,
  );

  return response.data;
}

export async function createCRMSchoolEditorialUsage(
  schoolId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/editorial-usages/`,
    payload,
  );

  return response.data;
}

export async function updateCRMSchoolEditorialUsage(
  schoolId,
  usageId,
  payload,
) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/editorial-usages/${usageId}/`,
    payload,
  );

  return response.data;
}

export async function getCRMReferenceLevels() {
  const response = await axiosClient.get(
    `${PUBLIC_CATALOG_BASE}/levels/`,
  );

  return normalizeList(response.data);
}

export async function getCRMReferenceGrades() {
  const response = await axiosClient.get(
    `${PUBLIC_CATALOG_BASE}/grades/`,
  );

  return normalizeList(response.data);
}


export async function getCRMReferenceAreas() {
  const response = await axiosClient.get(
    `${PUBLIC_CATALOG_BASE}/areas/`,
  );

  return normalizeList(response.data);
}

export async function getCRMReferenceProviders() {
  const response = await axiosClient.get(
    `${PUBLIC_CATALOG_BASE}/providers/`,
  );

  return normalizeList(response.data);
}

export async function getCRMSchoolActivities(
  schoolId,
  params = {},
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/activities/`,
    {
      params,
    },
  );

  return response.data;
}

export async function getCRMSchoolCommercialHistory(schoolId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/commercial-history/`,
  );

  return response.data;
}

export async function createCRMSchoolActivity(
  schoolId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/activities/`,
    payload,
  );

  return response.data;
}

export async function uploadCRMSchoolActivityEvidence(
  schoolId,
  activityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/activities/${activityId}/evidence/`,
    payload,
  );

  return response.data;
}

export async function getCRMSchoolWorkItems(
  schoolId,
  params = {},
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/work-items/`,
    {
      params,
    },
  );

  return response.data;
}

export async function createCRMSchoolTask(
  schoolId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/tasks/`,
    payload,
  );

  return response.data;
}

export async function createCRMSchoolEvent(
  schoolId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/events/`,
    payload,
  );

  return response.data;
}

export async function createCRMSchoolReminder(
  schoolId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/schools/${schoolId}/reminders/`,
    payload,
  );

  return response.data;
}

export async function getCRMCampaigns(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/campaigns/`,
    {
      params,
    },
  );

  return normalizeList(response.data);
}

export async function createCRMCampaign(payload) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/campaigns/`, payload,
  );
  return response.data;
}

export async function updateCRMCampaign(id, payload) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/campaigns/${id}/`, payload,
  );
  return response.data;
}

export async function setupInitialCRMPipeline() {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/pipelines/configurar-inicial/`, {},
  );
  return response.data;
}

export async function getCRMPipelines(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/pipelines/`,
    {
      params,
    },
  );

  return normalizeList(response.data);
}

export async function getCRMOpportunities(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/`,
    {
      params,
    },
  );

  return response.data;
}

export async function createCRMOpportunity(payload) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/`,
    payload,
  );

  return response.data;
}

export async function changeCRMOpportunityStage(
  opportunityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/change-stage/`,
    payload,
  );

  return response.data;
}

export async function getCRMOpportunity(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/`,
  );

  return response.data;
}
export async function inheritCRMOpportunitySchoolAssignment(opportunityId) {
  const { data } = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/inherit-school-assignment/`,
  );
  return data;
}

export async function getCRMOpportunityProjectionBase(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/projection-base/`,
  );

  return response.data;
}

export async function getCRMOpportunityProjection(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/projection/`,
  );

  return response.data;
}

export async function saveCRMOpportunityProjection(
  opportunityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/projection/`,
    payload,
  );

  return response.data;
}

export async function getCRMOpportunityProjectionHistory(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/projection-history/`,
  );

  return response.data;
}

export async function getCRMOpportunityProjectionProducts(
  opportunityId,
  params,
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/projection-products/`,
    { params },
  );

  return response.data;
}

export async function getCRMOpportunityActivities(
  opportunityId,
  params = {},
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/activities/`,
    { params },
  );

  return response.data;
}

export async function createCRMOpportunityActivity(
  opportunityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/activities/`,
    payload,
  );

  return response.data;
}

export async function uploadCRMOpportunityActivityEvidence(
  opportunityId,
  activityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/activities/${activityId}/evidence/`,
    payload,
  );

  return response.data;
}

export async function getCRMOpportunityWorkItems(
  opportunityId,
  params = {},
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/work-items/`,
    { params },
  );

  return response.data;
}

export async function getCRMOpportunityHistory(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/history/`,
  );

  return response.data;
}

export async function getCRMOpportunityCommercialHistory(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/commercial-history/`,
  );

  return response.data;
}

export async function getCRMOpportunityQuotations(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/`,
  );

  return response.data;
}

export async function previewCRMOpportunityQuotationFinancials(
  opportunityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/financial-preview/`,
    payload,
  );

  return response.data;
}

export async function createCRMOpportunityQuotationFromProjection(
  opportunityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/from-projection/`,
    payload,
  );

  return response.data;
}

export async function updateCRMOpportunityQuotationDraft(
  opportunityId,
  quotationId,
  payload,
) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/${quotationId}/draft/`,
    payload,
  );

  return response.data;
}

export async function approveCRMOpportunityQuotationDiscount(
  opportunityId,
  quotationId,
  payload = {},
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/${quotationId}/approve-discount/`,
    payload,
  );

  return response.data;
}

export async function sendCRMOpportunityQuotation(
  opportunityId,
  quotationId,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/${quotationId}/send/`,
  );

  return response.data;
}

export async function acceptCRMOpportunityQuotation(
  opportunityId,
  quotationId,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/${quotationId}/accept/`,
  );

  return response.data;
}

export async function reopenCRMOpportunityQuotationNegotiation(
  opportunityId,
  quotationId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/quotations/${quotationId}/reopen-negotiation/`,
    payload,
  );

  return response.data;
}

export async function startCRMOpportunityAdoptionRevision(
  opportunityId,
  reason,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/adoptions/start-revision/`,
    { reason },
  );
  return response.data;
}

export async function cancelCRMOpportunityAdoptionRevision(opportunityId) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/adoptions/cancel-revision/`,
    {},
  );
  return response.data;
}

export async function getCRMOpportunityAdoptions(opportunityId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/adoptions/`,
  );

  return response.data;
}

export async function confirmCRMOpportunityAdoption(
  opportunityId,
  payload,
) {
  const response = await axiosClient.post(
    `${CRM_ADMIN_BASE}/opportunities/${opportunityId}/adoptions/`,
    payload,
  );

  return response.data;
}

export async function getCRMContacts(params = {}) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/contacts/`,
    {
      params,
    },
  );

  return response.data;
}

export async function getCRMContact(contactId) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/contacts/${contactId}/`,
  );

  return response.data;
}

export async function updateCRMContact(contactId, payload) {
  const response = await axiosClient.patch(
    `${CRM_ADMIN_BASE}/contacts/${contactId}/`,
    payload,
  );

  return response.data;
}

export async function getCRMContactActivities(
  contactId,
  params = {},
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/contacts/${contactId}/activities/`,
    {
      params,
    },
  );

  return response.data;
}

export async function getCRMContactWorkItems(
  contactId,
  params = {},
) {
  const response = await axiosClient.get(
    `${CRM_ADMIN_BASE}/contacts/${contactId}/work-items/`,
    {
      params,
    },
  );

  return response.data;
}