import {
  getAlertLink,
  getDashboardLink,
  getDeviceLink,
  getWebsiteLink
} from '../../src/utils/resourceLinks.js';
import { createTestClient, TestMCPClient } from '../utils/testClient.js';
import { assertToolSuccess, extractToolData } from '../utils/testHelpers.js';

describe('resource link samples (console output)', () => {
  let client: TestMCPClient;
  const company = global.testConfig?.lmAccount ?? 'example';

  beforeAll(async () => {
    client = await createTestClient('resource-link-samples');
  });

  const sampleConfigs: Array<{
    label: string;
    tool: string;
  }> = [
    { label: 'dashboard', tool: 'lm_dashboard' },
    { label: 'device', tool: 'lm_device' },
    { label: 'website', tool: 'lm_website' },
    { label: 'alert', tool: 'lm_alert' }
  ];

  function parseGroupIds(value: unknown): Array<number | string> | undefined {
    if (!value) return undefined;
    if (Array.isArray(value)) {
      const parsed = value.filter(v => !(v === null || typeof v === 'undefined'));
      return parsed.length ? parsed : undefined;
    }
    if (typeof value === 'string') {
      const parts = value
        .split(',')
        .map(segment => segment.trim())
        .filter(Boolean);
      return parts.length ? parts : undefined;
    }
    if (typeof value === 'number' || typeof value === 'bigint') {
      return [Number(value)];
    }
    return undefined;
  }

  function buildLink(label: string, sample: unknown): string {
    if (!sample || typeof sample !== 'object') return 'n/a';

    try {
      switch (label) {
        case 'dashboard': {
          const dashboard = sample as { id?: unknown; groupId?: unknown };
          return getDashboardLink({
            company,
            dashboardId: dashboard.id as number | string,
            groupIds: parseGroupIds(dashboard.groupId)
          });
        }
        case 'device': {
          const device = sample as { id?: unknown };
          return getDeviceLink({ company, deviceId: device.id as number | string });
        }
        case 'website': {
          const website = sample as { id?: unknown };
          return getWebsiteLink({ company, websiteId: website.id as number | string });
        }
        case 'alert': {
          const alert = sample as { id?: unknown };
          return getAlertLink({ company, alertId: alert.id as number | string });
        }
        default:
          return 'n/a';
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return `link-error: ${message}`;
    }
  }

  for (const config of sampleConfigs) {
    test(`logs sample ${config.label}`, async () => {
      const result = await client.callTool(config.tool, {
        operation: 'list',
        size: 1,
        autoPaginate: false
      });

      assertToolSuccess(result);

      const data = extractToolData<{ items?: unknown[] }>(result);
      const items = Array.isArray(data.items) ? data.items : [];
      const sample = items[0] ?? null;
      const link = buildLink(config.label, sample);

      console.log(`[resource-links] sample ${config.label} link: ${link}`);

      expect(Array.isArray(items)).toBe(true);
    }, 30000);
  }
});
