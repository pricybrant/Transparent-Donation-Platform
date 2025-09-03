import { describe, expect, it, vi, beforeEach } from "vitest";

// Interfaces for type safety
interface ClarityResponse<T> {
  ok: boolean;
  value: T | number; // number for error codes
}

interface Milestone {
  id: number;
  description: string;
  target_block: number;
  release_percentage: number;
  status: string;
  proof_hash: string | null;
  verified_at: number | null;
  impact_metrics: Array<{ metric_name: string; value: number }>;
}

interface ProjectMilestones {
  milestones: Milestone[];
}

interface ProjectStatus {
  owner: string;
  total_milestones: number;
  completed_milestones: number;
  is_active: boolean;
  total_funds: number;
  released_funds: number;
}

interface ContractState {
  project_milestones: Map<number, ProjectMilestones>;
  project_status: Map<number, ProjectStatus>;
  contract_owner: string;
  oracle_address: string;
  escrow_address: string;
  audit_address: string;
  metrics_address: string;
}

// Mock contract implementation
class MilestoneManagerMock {
  private state: ContractState = {
    project_milestones: new Map(),
    project_status: new Map(),
    contract_owner: "deployer",
    oracle_address: "oracle",
    escrow_address: "escrow",
    audit_address: "audit",
    metrics_address: "metrics",
  };

  private ERR_UNAUTHORIZED = 100;
  private ERR_PROJECT_NOT_FOUND = 101;
  private ERR_MILESTONE_NOT_FOUND = 102;
  private ERR_INVALID_MILESTONE_STATUS = 103;
  private ERR_INSUFFICIENT_FUNDS = 104;
  private ERR_ORACLE_VERIFICATION_FAILED = 105;
  private ERR_INVALID_PARAMETERS = 106;
  private ERR_MILESTONE_ALREADY_VERIFIED = 107;
  private ERR_PROJECT_COMPLETED = 108;
  private ERR_NOT_PROJECT_OWNER = 109;
  private ERR_INVALID_RELEASE_PERCENTAGE = 110;
  private ERR_AUDIT_LOG_FAILED = 111;
  private ERR_IMPACT_UPDATE_FAILED = 112;
  private MAX_MILESTONES_PER_PROJECT = 10;

  // Mock block height
  private mock_block_height = 100;

  private is_project_owner(project_id: number, caller: string): boolean {
    const status = this.state.project_status.get(project_id);
    return !!status && status.owner === caller;
  }

  private get_milestone_index(project_id: number, milestone_id: number): { index: number | null; found: boolean } {
    const milestones = this.state.project_milestones.get(project_id)?.milestones ?? [];
    const index = milestones.findIndex(m => m.id === milestone_id);
    return { index: index !== -1 ? index : null, found: index !== -1 };
  }

  private update_milestone_status(
    project_id: number,
    milestone_id: number,
    new_status: string,
    proof: string | null,
    verified_time: number | null
  ): ClarityResponse<boolean> {
    const proj_milestones = this.state.project_milestones.get(project_id);
    if (!proj_milestones) return { ok: false, value: this.ERR_PROJECT_NOT_FOUND };

    const { index } = this.get_milestone_index(project_id, milestone_id);
    if (index === null) return { ok: false, value: this.ERR_MILESTONE_NOT_FOUND };

    const milestone = proj_milestones.milestones[index];
    proj_milestones.milestones[index] = {
      ...milestone,
      status: new_status,
      proof_hash: proof,
      verified_at: verified_time,
    };
    this.state.project_milestones.set(project_id, proj_milestones);
    return { ok: true, value: true };
  }

  private log_audit(project_id: number, milestone_id: number, action: string, details: string): ClarityResponse<boolean> {
    // Simulate logging
    console.log({ event: "audit-log", project: project_id, milestone: milestone_id, action, details });
    return { ok: true, value: true };
  }

  private update_impact_metrics(project_id: number, metrics: Array<{ metric_name: string; value: number }>): ClarityResponse<boolean> {
    // Simulate update
    console.log({ event: "impact-update", project: project_id, metrics });
    return { ok: true, value: true };
  }

  private release_funds_from_escrow(project_id: number, amount: number, recipient: string): ClarityResponse<boolean> {
    // Simulate release
    console.log({ event: "fund-release", project: project_id, amount, recipient });
    return { ok: true, value: true };
  }

  create_project_milestones(
    caller: string,
    project_id: number,
    milestones: Array<{
      id: number;
      description: string;
      target_block: number;
      release_percentage: number;
      impact_metrics: Array<{ metric_name: string; value: number }>;
    }>
  ): ClarityResponse<boolean> {
    if (this.state.project_milestones.has(project_id)) {
      return { ok: false, value: this.ERR_INVALID_PARAMETERS };
    }
    const status = this.state.project_status.get(project_id);
    if (!status) return { ok: false, value: this.ERR_INVALID_PARAMETERS };

    if (!this.is_project_owner(project_id, caller)) {
      return { ok: false, value: this.ERR_NOT_PROJECT_OWNER };
    }

    const total_percent = milestones.reduce((acc, m) => acc + m.release_percentage, 0);
    if (total_percent !== 100) return { ok: false, value: this.ERR_INVALID_RELEASE_PERCENTAGE };

    if (milestones.length > this.MAX_MILESTONES_PER_PROJECT) {
      return { ok: false, value: this.ERR_INVALID_PARAMETERS };
    }

    const init_milestones: Milestone[] = milestones.map(m => ({
      ...m,
      status: "pending",
      proof_hash: null,
      verified_at: null,
    }));

    this.state.project_milestones.set(project_id, { milestones: init_milestones });
    this.state.project_status.set(project_id, {
      ...status,
      total_milestones: milestones.length,
      is_active: true,
    });

    this.log_audit(project_id, 0, "milestones-created", "Project milestones initialized");
    return { ok: true, value: true };
  }

  submit_milestone_proof(caller: string, project_id: number, milestone_id: number, proof_hash: string): ClarityResponse<boolean> {
    const status = this.state.project_status.get(project_id);
    if (!status) return { ok: false, value: this.ERR_PROJECT_NOT_FOUND };

    if (!this.is_project_owner(project_id, caller)) {
      return { ok: false, value: this.ERR_NOT_PROJECT_OWNER };
    }

    if (!status.is_active) return { ok: false, value: this.ERR_PROJECT_COMPLETED };

    const milestone = this.get_milestone(project_id, milestone_id).value;
    if (!milestone) return { ok: false, value: this.ERR_MILESTONE_NOT_FOUND };

    if (milestone.status !== "pending") return { ok: false, value: this.ERR_INVALID_MILESTONE_STATUS };

    this.update_milestone_status(project_id, milestone_id, "submitted", proof_hash, null);
    this.log_audit(project_id, milestone_id, "proof-submitted", `Proof hash: ${proof_hash}`);
    return { ok: true, value: true };
  }

  verify_milestone(caller: string, project_id: number, milestone_id: number, oracle_verified: boolean): ClarityResponse<boolean> {
    if (caller !== this.state.oracle_address) return { ok: false, value: this.ERR_UNAUTHORIZED };

    const status = this.state.project_status.get(project_id);
    if (!status) return { ok: false, value: this.ERR_PROJECT_NOT_FOUND };

    const milestone_opt = this.get_milestone(project_id, milestone_id);
    if (!milestone_opt.ok || !milestone_opt.value) return { ok: false, value: this.ERR_MILESTONE_NOT_FOUND };

    const milestone = milestone_opt.value;

    if (milestone.status !== "submitted") return { ok: false, value: this.ERR_INVALID_MILESTONE_STATUS };

    if (!oracle_verified) {
      this.update_milestone_status(project_id, milestone_id, "rejected", milestone.proof_hash, null);
      this.log_audit(project_id, milestone_id, "verification-rejected", "Oracle rejected proof");
      return { ok: true, value: false };
    }

    const release_amount = Math.floor((milestone.release_percentage * status.total_funds) / 100);
    if (status.total_funds < release_amount) return { ok: false, value: this.ERR_INSUFFICIENT_FUNDS };

    this.update_milestone_status(project_id, milestone_id, "verified", milestone.proof_hash, this.mock_block_height);
    this.release_funds_from_escrow(project_id, release_amount, status.owner);
    this.update_impact_metrics(project_id, milestone.impact_metrics);

    const new_completed = status.completed_milestones + 1;
    const new_status = {
      ...status,
      completed_milestones: new_completed,
      released_funds: status.released_funds + release_amount,
      is_active: new_completed < status.total_milestones,
    };
    this.state.project_status.set(project_id, new_status);

    this.log_audit(project_id, milestone_id, "verification-approved", `Released ${release_amount}`);
    return { ok: true, value: true };
  }

  get_project_milestones(project_id: number): ClarityResponse<ProjectMilestones | null> {
    return { ok: true, value: this.state.project_milestones.get(project_id) ?? null };
  }

  get_project_status(project_id: number): ClarityResponse<ProjectStatus | null> {
    return { ok: true, value: this.state.project_status.get(project_id) ?? null };
  }

  get_milestone(project_id: number, milestone_id: number): ClarityResponse<Milestone | null> {
    const milestones = this.state.project_milestones.get(project_id)?.milestones ?? [];
    const milestone = milestones.find(m => m.id === milestone_id) ?? null;
    return { ok: true, value: milestone };
  }

  set_oracle_address(caller: string, new_oracle: string): ClarityResponse<boolean> {
    if (caller !== this.state.contract_owner) return { ok: false, value: this.ERR_UNAUTHORIZED };
    this.state.oracle_address = new_oracle;
    return { ok: true, value: true };
  }

  // For testing
  test_init_project(caller: string, project_id: number, owner: string, total_funds: number): ClarityResponse<boolean> {
    if (caller !== this.state.contract_owner) return { ok: false, value: this.ERR_UNAUTHORIZED };
    this.state.project_status.set(project_id, {
      owner,
      total_milestones: 0,
      completed_milestones: 0,
      is_active: true,
      total_funds,
      released_funds: 0,
    });
    return { ok: true, value: true };
  }
}

// Test setup
const accounts = {
  deployer: "deployer",
  owner: "project_owner",
  oracle: "oracle",
  user: "user",
};

describe("MilestoneManager Contract", () => {
  let contract: MilestoneManagerMock;

  beforeEach(() => {
    contract = new MilestoneManagerMock();
    vi.resetAllMocks();
    // Init a test project
    contract.test_init_project(accounts.deployer, 1, accounts.owner, 10000);
  });

  it("should allow project owner to create milestones", () => {
    const milestones = [
      { id: 1, description: "Milestone 1", target_block: 100, release_percentage: 50, impact_metrics: [{ metric_name: "lives_saved", value: 10 }] },
      { id: 2, description: "Milestone 2", target_block: 200, release_percentage: 50, impact_metrics: [{ metric_name: "meals_provided", value: 100 }] },
    ];
    const result = contract.create_project_milestones(accounts.owner, 1, milestones);
    expect(result).toEqual({ ok: true, value: true });

    const proj_milestones = contract.get_project_milestones(1).value;
    expect(proj_milestones?.milestones.length).toBe(2);
    expect(proj_milestones?.milestones[0].status).toBe("pending");

    const status = contract.get_project_status(1).value;
    expect(status?.total_milestones).toBe(2);
  });

  it("should prevent non-owner from creating milestones", () => {
    const milestones = [];
    const result = contract.create_project_milestones(accounts.user, 1, milestones);
    expect(result).toEqual({ ok: false, value: 109 });
  });

  it("should allow owner to submit proof", () => {
    // First create milestones
    const milestones = [{ id: 1, description: "Test", target_block: 100, release_percentage: 100, impact_metrics: [] }];
    contract.create_project_milestones(accounts.owner, 1, milestones);

    const result = contract.submit_milestone_proof(accounts.owner, 1, 1, "proofhash123");
    expect(result).toEqual({ ok: true, value: true });

    const milestone = contract.get_milestone(1, 1).value;
    expect(milestone?.status).toBe("submitted");
    expect(milestone?.proof_hash).toBe("proofhash123");
  });

  it("should prevent submitting proof for non-pending milestone", () => {
    const milestones = [{ id: 1, description: "Test", target_block: 100, release_percentage: 100, impact_metrics: [] }];
    contract.create_project_milestones(accounts.owner, 1, milestones);

    // Submit once
    contract.submit_milestone_proof(accounts.owner, 1, 1, "proof");

    // Try again
    const result = contract.submit_milestone_proof(accounts.owner, 1, 1, "newproof");
    expect(result).toEqual({ ok: false, value: 103 });
  });

  it("should allow oracle to verify milestone and release funds", () => {
    const milestones = [{ id: 1, description: "Test", target_block: 100, release_percentage: 100, impact_metrics: [{ metric_name: "test", value: 5 }] }];
    contract.create_project_milestones(accounts.owner, 1, milestones);
    contract.submit_milestone_proof(accounts.owner, 1, 1, "proof");

    const result = contract.verify_milestone(accounts.oracle, 1, 1, true);
    expect(result).toEqual({ ok: true, value: true });

    const milestone = contract.get_milestone(1, 1).value;
    expect(milestone?.status).toBe("verified");

    const status = contract.get_project_status(1).value;
    expect(status?.released_funds).toBe(10000);
    expect(status?.is_active).toBe(false);
  });

  it("should reject verification if not oracle", () => {
    const result = contract.verify_milestone(accounts.user, 1, 1, true);
    expect(result).toEqual({ ok: false, value: 100 });
  });

  it("should handle rejection by oracle", () => {
    const milestones = [{ id: 1, description: "Test", target_block: 100, release_percentage: 100, impact_metrics: [] }];
    contract.create_project_milestones(accounts.owner, 1, milestones);
    contract.submit_milestone_proof(accounts.owner, 1, 1, "proof");

    const result = contract.verify_milestone(accounts.oracle, 1, 1, false);
    expect(result).toEqual({ ok: true, value: false });

    const milestone = contract.get_milestone(1, 1).value;
    expect(milestone?.status).toBe("rejected");
  });

  it("should prevent verification on non-submitted milestone", () => {
    const milestones = [{ id: 1, description: "Test", target_block: 100, release_percentage: 100, impact_metrics: [] }];
    contract.create_project_milestones(accounts.owner, 1, milestones);

    const result = contract.verify_milestone(accounts.oracle, 1, 1, true);
    expect(result).toEqual({ ok: false, value: 103 });
  });

  it("should enforce total percentage sum to 100", () => {
    const milestones = [
      { id: 1, description: "Test1", target_block: 100, release_percentage: 40, impact_metrics: [] },
      { id: 2, description: "Test2", target_block: 200, release_percentage: 50, impact_metrics: [] },
    ];
    const result = contract.create_project_milestones(accounts.owner, 1, milestones);
    expect(result).toEqual({ ok: false, value: 110 });
  });

  it("should allow admin to set oracle address", () => {
    const result = contract.set_oracle_address(accounts.deployer, "new_oracle");
    expect(result).toEqual({ ok: true, value: true });
  });

  it("should prevent non-admin from setting oracle", () => {
    const result = contract.set_oracle_address(accounts.user, "new_oracle");
    expect(result).toEqual({ ok: false, value: 100 });
  });
});