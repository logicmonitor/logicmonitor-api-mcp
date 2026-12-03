import { jest } from '@jest/globals';
import type { LogicMonitorClient } from '../../../src/api/client.js';
import { DeviceGroupHandler } from '../../../src/resources/deviceGroup/deviceGroupHandler.js';
import { SessionManager } from '../../../src/session/sessionManager.js';
import type { BaseOperationArgs } from '../../../src/types/operations.js';

type MockClient = {
  listDeviceGroups: jest.Mock;
  createDeviceGroup: jest.Mock;
  updateDeviceGroup: jest.Mock;
  deleteDeviceGroup: jest.Mock;
};

function createMockClient(): MockClient {
  return {
    listDeviceGroups: jest.fn(async () => ({
      items: [{ id: 30, name: 'filter-match' }],
      total: 1
    })),
    createDeviceGroup: jest.fn(async (payload: Record<string, unknown>) => ({
      data: { id: 100, ...payload },
      raw: {},
      meta: {}
    })),
    updateDeviceGroup: jest.fn(async (groupId: number, updates: Record<string, unknown>) => ({
      data: { id: groupId, name: 'updated', ...updates },
      raw: {},
      meta: {}
    })),
    deleteDeviceGroup: jest.fn(async (groupId: number, params?: { deleteChildren?: boolean }) => ({
      data: {
        groupId,
        deleteChildren: params?.deleteChildren ?? false
      },
      raw: {},
      meta: {}
    }))
  };
}

function createHandler(client: MockClient, sessionManager = new SessionManager()) {
  const sessionId = 'device-group-dry-run-test';
  sessionManager.setVariable(sessionId, 'previousGroups', [{ id: 20, name: 'previous-match' }]);
  sessionManager.setVariable(sessionId, 'previousGroupIds', [21]);

  return {
    handler: new DeviceGroupHandler(
      client as unknown as LogicMonitorClient,
      sessionManager,
      sessionId
    ),
    sessionId,
    sessionManager
  };
}

describe('device-group dry run', () => {
  test.each([
    {
      label: 'single create',
      args: {
        operation: 'create',
        name: 'single-dry-run',
        parentId: 1,
        batchOptions: { dryRun: true }
      },
      expectedInput: {
        name: 'single-dry-run',
        parentId: 1
      }
    },
    {
      label: 'batch create',
      args: {
        operation: 'create',
        groups: [
          { name: 'batch-dry-run', parentId: 1 }
        ],
        batchOptions: { dryRun: true }
      },
      expectedInput: {
        name: 'batch-dry-run',
        parentId: 1
      }
    }
  ])('validates $label without creating a group', async ({ args, expectedInput }) => {
    const client = createMockClient();
    const { handler, sessionId, sessionManager } = createHandler(client);

    const result = await handler.handleOperation(args as BaseOperationArgs);

    expect(client.createDeviceGroup).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      success: true,
      dryRun: true,
      request: {
        operation: 'create',
        dryRun: true
      },
      summary: {
        total: 1,
        succeeded: 1,
        failed: 0
      }
    });
    expect(result.results).toEqual([
      {
        index: 0,
        success: true,
        dryRun: true,
        input: expectedInput
      }
    ]);
    expect(sessionManager.getContext(sessionId).lastOperation).toBeUndefined();
  });

  test.each([
    {
      label: 'explicit groups',
      selection: {
        groups: [{ id: 10, description: 'per-group' }]
      },
      expectedMode: 'explicit',
      expectedId: 10
    },
    {
      label: 'previous objects',
      selection: {
        applyToPrevious: 'previousGroups'
      },
      expectedMode: 'previous',
      expectedId: 20
    },
    {
      label: 'previous IDs',
      selection: {
        applyToPrevious: 'previousGroupIds'
      },
      expectedMode: 'previous',
      expectedId: 21
    },
    {
      label: 'filter',
      selection: {
        filter: 'name:filter-match'
      },
      expectedMode: 'filter',
      expectedId: 30
    }
  ])('validates batch update targets from $label without updating', async ({
    selection,
    expectedMode,
    expectedId
  }) => {
    const client = createMockClient();
    const { handler } = createHandler(client);

    const result = await handler.handleOperation({
      operation: 'update',
      ...selection,
      updates: { description: 'planned-update' },
      batchOptions: { dryRun: true }
    } as BaseOperationArgs);

    expect(client.updateDeviceGroup).not.toHaveBeenCalled();
    expect(client.listDeviceGroups).toHaveBeenCalledTimes(expectedMode === 'filter' ? 1 : 0);
    expect(result).toMatchObject({
      success: true,
      dryRun: true,
      request: {
        operation: 'update',
        dryRun: true,
        batch: true,
        mode: expectedMode
      }
    });
    expect(result.results?.[0]).toMatchObject({
      success: true,
      dryRun: true,
      input: {
        groupId: expectedId
      }
    });
  });

  test.each([
    {
      label: 'explicit groups',
      selection: {
        groups: [{ id: 10 }]
      },
      expectedMode: 'explicit',
      expectedId: 10
    },
    {
      label: 'previous objects',
      selection: {
        applyToPrevious: 'previousGroups'
      },
      expectedMode: 'previous',
      expectedId: 20
    },
    {
      label: 'previous IDs',
      selection: {
        applyToPrevious: 'previousGroupIds'
      },
      expectedMode: 'previous',
      expectedId: 21
    },
    {
      label: 'filter',
      selection: {
        filter: 'name:filter-match'
      },
      expectedMode: 'filter',
      expectedId: 30
    }
  ])('validates batch delete targets from $label without deleting', async ({
    selection,
    expectedMode,
    expectedId
  }) => {
    const client = createMockClient();
    const { handler } = createHandler(client);

    const result = await handler.handleOperation({
      operation: 'delete',
      ...selection,
      deleteChildren: true,
      batchOptions: { dryRun: true }
    } as BaseOperationArgs);

    expect(client.deleteDeviceGroup).not.toHaveBeenCalled();
    expect(client.listDeviceGroups).toHaveBeenCalledTimes(expectedMode === 'filter' ? 1 : 0);
    expect(result).toMatchObject({
      success: true,
      dryRun: true,
      request: {
        operation: 'delete',
        dryRun: true,
        batch: true,
        mode: expectedMode
      }
    });
    expect(result.results?.[0]).toMatchObject({
      success: true,
      dryRun: true,
      input: {
        groupId: expectedId,
        deleteChildren: true
      }
    });
  });

  it('does not execute direct update or delete dry runs', async () => {
    const client = createMockClient();
    const { handler, sessionId, sessionManager } = createHandler(client);

    const updateResult = await handler.handleOperation({
      operation: 'update',
      groupId: 40,
      description: 'planned-single-update',
      batchOptions: { dryRun: true }
    } as BaseOperationArgs);
    const deleteResult = await handler.handleOperation({
      operation: 'delete',
      id: 41,
      batchOptions: { dryRun: true }
    } as BaseOperationArgs);

    expect(client.updateDeviceGroup).not.toHaveBeenCalled();
    expect(client.deleteDeviceGroup).not.toHaveBeenCalled();
    expect(updateResult).toMatchObject({
      success: true,
      dryRun: true,
      request: {
        operation: 'update',
        batch: false,
        groupId: 40
      }
    });
    expect(deleteResult).toMatchObject({
      success: true,
      dryRun: true,
      request: {
        operation: 'delete',
        batch: false,
        groupId: 41
      }
    });
    expect(sessionManager.getContext(sessionId).lastOperation).toBeUndefined();
  });

  it('rejects invalid dry-run inputs before any API call', async () => {
    const client = createMockClient();
    const { handler } = createHandler(client);

    await expect(handler.handleOperation({
      operation: 'create',
      name: 'missing-parent',
      batchOptions: { dryRun: true }
    } as BaseOperationArgs)).rejects.toThrow('parentId');

    await expect(handler.handleOperation({
      operation: 'update',
      groups: [{ description: 'missing-id' }],
      batchOptions: { dryRun: true }
    } as BaseOperationArgs)).rejects.toThrow('id or groupId');

    await expect(handler.handleOperation({
      operation: 'delete',
      groups: [{}],
      batchOptions: { dryRun: true }
    } as BaseOperationArgs)).rejects.toThrow('id or groupId');

    expect(client.createDeviceGroup).not.toHaveBeenCalled();
    expect(client.updateDeviceGroup).not.toHaveBeenCalled();
    expect(client.deleteDeviceGroup).not.toHaveBeenCalled();
    expect(client.listDeviceGroups).not.toHaveBeenCalled();
  });

  it('preserves normal mutation execution when dryRun is false or omitted', async () => {
    const client = createMockClient();
    const { handler } = createHandler(client);

    await handler.handleOperation({
      operation: 'create',
      name: 'normal-create',
      parentId: 1
    } as BaseOperationArgs);
    await handler.handleOperation({
      operation: 'update',
      id: 50,
      description: 'normal-update'
    } as BaseOperationArgs);
    await handler.handleOperation({
      operation: 'update',
      groups: [{ id: 51, description: 'normal-batch-update' }],
      batchOptions: { dryRun: false }
    } as BaseOperationArgs);
    await handler.handleOperation({
      operation: 'delete',
      id: 52
    } as BaseOperationArgs);
    await handler.handleOperation({
      operation: 'delete',
      groups: [{ id: 53 }],
      batchOptions: { dryRun: false }
    } as BaseOperationArgs);

    expect(client.createDeviceGroup).toHaveBeenCalledTimes(1);
    expect(client.updateDeviceGroup).toHaveBeenCalledTimes(2);
    expect(client.deleteDeviceGroup).toHaveBeenCalledTimes(2);
  });
});
