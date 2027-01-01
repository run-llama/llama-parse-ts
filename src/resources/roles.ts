// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import { APIResource } from '../core/resource';
import { APIPromise } from '../core/api-promise';
import { RequestOptions } from '../internal/request-options';

export class Roles extends APIResource {
  /**
   * List the roles a grant can hold on an organization or a project, and what each
   * allows.
   */
  list(options?: RequestOptions): APIPromise<RoleListResponse> {
    return this._client.get('/api/v2/roles', options);
  }
}

/**
 * A role a grant can hold at one scope, and what it allows.
 */
export interface RoleDefinition {
  /**
   * Whether new grants may use this role. Older roles are reported but not
   * assignable.
   */
  assignable: boolean;

  /**
   * The role's name.
   */
  name: 'admin' | 'agent_viewer' | 'viewer' | 'viewer_v2';

  /**
   * What a holder of this role may do at this scope.
   */
  permissions: Array<
    | 'org:member:manage'
    | 'org:read'
    | 'org:write'
    | 'project:api_key:manage'
    | 'project:create'
    | 'project:extract:manage'
    | 'project:job:write'
    | 'project:read'
    | 'project:write'
    | 'token_vault_app:manage'
  >;

  /**
   * Whether the role is held on an organization or a project.
   */
  scope_type: 'organization' | 'project';
}

export type RoleListResponse = Array<RoleDefinition>;

export declare namespace Roles {
  export { type RoleDefinition as RoleDefinition, type RoleListResponse as RoleListResponse };
}
