// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import LlamaCloud from '@llamaindex/llama-cloud';

const client = new LlamaCloud({
  apiKey: 'My API Key',
  baseURL: process.env['TEST_API_BASE_URL'] ?? 'http://127.0.0.1:4010',
});

describe('resource users', () => {
  // Mock server tests are disabled
  test.skip('setAccess: only required params', async () => {
    const responsePromise = client.organizations.users.setAccess('user_id', {
      organization_id: '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
    });
    const rawResponse = await responsePromise.asResponse();
    expect(rawResponse).toBeInstanceOf(Response);
    const response = await responsePromise;
    expect(response).not.toBeInstanceOf(Response);
    const dataAndResponse = await responsePromise.withResponse();
    expect(dataAndResponse.data).toBe(response);
    expect(dataAndResponse.response).toBe(rawResponse);
  });

  // Mock server tests are disabled
  test.skip('setAccess: required and optional params', async () => {
    const response = await client.organizations.users.setAccess('user_id', {
      organization_id: '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
      organization_role: 'viewer_v2',
      project_roles: [{ project_id: '9b1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d', role: 'admin' }],
    });
  });
});
