const { createObjectCsvStringifier } = require('csv-writer');

/**
 * Serializes a list of Lead documents into an RFC 4180 compliant CSV string.
 * @param {Array} leads - The Mongoose Lead documents.
 * @returns {string} Fully formatted CSV document string.
 */
const exportLeadsToCSV = (leads) => {
  const csvStringifier = createObjectCsvStringifier({
    header: [
      { id: 'name', title: 'Name' },
      { id: 'email', title: 'Email' },
      { id: 'phone', title: 'Phone' },
      { id: 'company', title: 'Company' },
      { id: 'website', title: 'Website' },
      { id: 'source', title: 'Source' },
      { id: 'status', title: 'Status' },
      { id: 'priority', title: 'Priority' },
      { id: 'value', title: 'Estimated Value (INR)' },
      { id: 'assignedTo', title: 'Assigned To' },
      { id: 'createdBy', title: 'Created By' },
      { id: 'followUpDate', title: 'Follow-Up Date' },
      { id: 'createdAt', title: 'Created Date' },
    ],
  });

  const records = leads.map((lead) => ({
    name: lead.name || '',
    email: lead.email || '',
    phone: lead.phone || '',
    company: lead.company || '',
    website: lead.website || '',
    source: lead.source || '',
    status: lead.status || '',
    priority: lead.priority || '',
    value: lead.value || 0,
    assignedTo: lead.assignedTo ? lead.assignedTo.name : 'Unassigned',
    createdBy: lead.createdBy ? lead.createdBy.name : 'System',
    followUpDate: lead.followUpDate ? new Date(lead.followUpDate).toISOString().split('T')[0] : '',
    createdAt: lead.createdAt ? new Date(lead.createdAt).toISOString().split('T')[0] : '',
  }));

  const headerString = csvStringifier.getHeaderString();
  const recordsString = csvStringifier.stringifyRecords(records);

  return headerString + recordsString;
};

module.exports = { exportLeadsToCSV };
