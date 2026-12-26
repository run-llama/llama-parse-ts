// File generated from our OpenAPI spec by Stainless. See CONTRIBUTING.md for details.

import { APIResource } from '../../core/resource';
import * as GrantsAPI from './grants';
import { APIPromise } from '../../core/api-promise';
import { RequestOptions } from '../../internal/request-options';
import { path } from '../../internal/utils/path';

export class Users extends APIResource {
  /**
   * Set every role a member holds in the organization, replacing the ones they hold
   * now.
   *
   * The changes apply together or not at all. Returns the member's grants
   * afterwards. Needs the `admin` role on the organization: other members get 404,
   * as if it didn't exist, and a project-scoped API key gets 403.
   *
   * @example
   * ```ts
   * const memberAccess =
   *   await client.organizations.users.setAccess('user_id', {
   *     organization_id: '182bd5e5-6e1a-4fe4-a799-aa6d9a6ab26e',
   *   });
   * ```
   */
  setAccess(userID: string, params: UserSetAccessParams, options?: RequestOptions): APIPromise<MemberAccess> {
    const { organization_id, ...body } = params;
    return this._client.put(path`/api/v2/organizations/${organization_id}/users/${userID}/access`, {
      body,
      ...options,
    });
  }
}

/**
 * The grants a member holds in an organization after their access was set.
 */
export interface MemberAccess {
  /**
   * The member's grants, newest first: one per role in the request, so at most 1001.
   */
  grants: Array<GrantsAPI.Grant>;

  /**
   * The member's user ID.
   */
  user_id: string;
}

export interface UserSetAccessParams {
  /**
   * Path param
   */
  organization_id: string;

  /**
   * Body param: The member's role on the organization, which covers its projects as
   * the role allows. Omit it to give project roles only.
   */
  organization_role?: 'admin' | 'viewer_v2' | null;

  /**
   * Body param: The member's role on each project, beside any organization role.
   */
  project_roles?: Array<UserSetAccessParams.ProjectRole>;
}

export namespace UserSetAccessParams {
  /**
   * A member's role on one project.
   */
  export interface ProjectRole {
    /**
     * The project's ID.
     */
    project_id: string;

    /**
     * The role on that project.
     */
    role: 'admin' | 'viewer_v2';
  }
}

export declare namespace Users {
  export { type MemberAccess as MemberAccess, type UserSetAccessParams as UserSetAccessParams };
}
