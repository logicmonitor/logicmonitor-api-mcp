import {
  getAlertLink,
  getDashboardLink,
  getDeviceLink,
  getWebsiteLink
} from '../../src/utils/resourceLinks.js';

describe('resourceLinks', () => {
  const company = 'Example';

  it('builds dashboard link with group hierarchy', () => {
    const link = getDashboardLink({
      company,
      groupIds: [1, 20],
      dashboardId: 42
    });
    expect(link).toBe(
      'https://example.logicmonitor.com/santaba/uiv4/dashboards/dashboardGroups-1,dashboardGroups-20,dashboards-42'
    );
  });

  it('builds dashboard link without groups', () => {
    const link = getDashboardLink({
      company,
      dashboardId: 'main'
    });
    expect(link).toBe(
      'https://example.logicmonitor.com/santaba/uiv4/dashboards/dashboards-main'
    );
  });

  it('builds device link with simplified path', () => {
    const link = getDeviceLink({
      company: 'myCompany',
      deviceId: 99
    });
    expect(link).toBe(
      'https://mycompany.logicmonitor.com/santaba/uiv4/resources/treeNodes/t-d,id-99?source=details&tab=info'
    );
  });

  it('builds website link with simplified path', () => {
    const link = getWebsiteLink({
      company,
      websiteId: 101
    });
    expect(link).toBe(
      'https://example.logicmonitor.com/santaba/uiv4/websites/treeNodes/t-s,id-101?source=details&tab=info'
    );
  });

  it('builds alert link', () => {
    const link = getAlertLink({
      company,
      alertId: 'A-1234'
    });
    expect(link).toBe(
      'https://example.logicmonitor.com/santaba/uiv4/alerts/A-1234'
    );
  });

  it('throws when required identifiers are missing', () => {
    expect(() =>
      getDeviceLink({
        company,
        deviceId: '' as unknown as number
      })
    ).toThrow('deviceId is required to build URLs.');
  });
});

