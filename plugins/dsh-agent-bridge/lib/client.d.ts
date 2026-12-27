import { Stream } from "@agentclientprotocol/sdk";
import { z } from "zod";
import "ws";
import { RpcLogger } from "meshcall";
declare const IDSchema: z.ZodString;
type ID = z.infer<typeof IDSchema>;
declare const AgentDescriptorSchema: z.ZodObject<{
  id: z.ZodString;
  title: z.ZodString;
  version: z.ZodOptional<z.ZodString>;
  protocol_version: z.ZodLiteral<"0.1">;
  status: z.ZodEnum<{
    unauthenticated: "unauthenticated";
    error: "error";
    ready: "ready";
    starting: "starting";
  }>;
  error_message: z.ZodOptional<z.ZodString>;
  auth: z.ZodObject<{
    status: z.ZodEnum<{
      unauthenticated: "unauthenticated";
      authenticated: "authenticated";
      expired: "expired";
    }>;
    account_label: z.ZodOptional<z.ZodString>;
    methods: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"oauth_url">;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"device_code">;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"api_key">;
      label: z.ZodString;
      fields: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        required: z.ZodOptional<z.ZodBoolean>;
        input: z.ZodDiscriminatedUnion<[z.ZodObject<{
          type: z.ZodLiteral<"text">;
          placeholder: z.ZodOptional<z.ZodString>;
          secret: z.ZodOptional<z.ZodBoolean>;
          default_value: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"single_select">;
          options: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            description: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>>;
          allow_custom: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"multi_select">;
          options: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            description: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>>;
          allow_custom: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>], "type">;
      }, z.core.$strip>>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"external_cli">;
      label: z.ZodString;
      command_hint: z.ZodString;
    }, z.core.$strip>], "kind">>;
  }, z.core.$strip>;
  capabilities: z.ZodObject<{
    create_session: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    get_sessions: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    watch_sessions: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    inspect_context: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
  }, z.core.$catchall<z.ZodObject<{
    supported: z.ZodBoolean;
    available: z.ZodBoolean;
    reason: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>>>;
  ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
type AgentDescriptor = z.infer<typeof AgentDescriptorSchema>;
declare const AuthenticateResultSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  status: z.ZodLiteral<"authenticated">;
  account_label: z.ZodOptional<z.ZodString>;
}, z.core.$strip>, z.ZodObject<{
  status: z.ZodLiteral<"pending_external">;
  url: z.ZodOptional<z.ZodString>;
  user_code: z.ZodOptional<z.ZodString>;
  instructions: z.ZodOptional<z.ZodString>;
}, z.core.$strip>], "status">;
type AuthenticateResult = z.infer<typeof AuthenticateResultSchema>;
declare const SelectionValueSchema: z.ZodUnion<readonly [z.ZodString, z.ZodBoolean, z.ZodArray<z.ZodString>]>;
type SelectionValue = z.infer<typeof SelectionValueSchema>;
declare const SelectionSchema: z.ZodObject<{
  id: z.ZodString;
  kind: z.ZodEnum<{
    single: "single";
    multi: "multi";
    toggle: "toggle";
  }>;
  role: z.ZodString;
  label: z.ZodString;
  placement: z.ZodOptional<z.ZodEnum<{
    primary: "primary";
    overflow: "overflow";
  }>>;
  tone: z.ZodOptional<z.ZodEnum<{
    success: "success";
    default: "default";
    accent: "accent";
    warning: "warning";
    danger: "danger";
  }>>;
  disabled: z.ZodOptional<z.ZodBoolean>;
  disabled_reason: z.ZodOptional<z.ZodString>;
  value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
  values: z.ZodOptional<z.ZodArray<z.ZodString>>;
  options: z.ZodOptional<z.ZodArray<z.ZodObject<{
    value: z.ZodString;
    label: z.ZodString;
    short_label: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    group: z.ZodOptional<z.ZodString>;
    tone: z.ZodOptional<z.ZodEnum<{
      success: "success";
      default: "default";
      accent: "accent";
      warning: "warning";
      danger: "danger";
    }>>;
    badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
  }, z.core.$strip>>>;
  ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
type Selection = z.infer<typeof SelectionSchema>;
declare const CommandSchema: z.ZodObject<{
  id: z.ZodString;
  name: z.ZodString;
  title: z.ZodOptional<z.ZodString>;
  description: z.ZodOptional<z.ZodString>;
  source: z.ZodOptional<z.ZodString>;
  execution: z.ZodEnum<{
    turn: "turn";
    action: "action";
  }>;
  args: z.ZodOptional<z.ZodObject<{
    mode: z.ZodEnum<{
      optional: "optional";
      required: "required";
      none: "none";
    }>;
    placeholder: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>>;
  disabled: z.ZodOptional<z.ZodBoolean>;
  disabled_reason: z.ZodOptional<z.ZodString>;
  ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
type Command = z.infer<typeof CommandSchema>;
declare const SessionSchema: z.ZodObject<{
  id: z.ZodString;
  agent: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodOptional<z.ZodString>;
    version: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>;
  native_session_id: z.ZodOptional<z.ZodString>;
  title: z.ZodString;
  summary: z.ZodOptional<z.ZodString>;
  cwd: z.ZodOptional<z.ZodString>;
  branch: z.ZodOptional<z.ZodString>;
  status: z.ZodEnum<{
    error: "error";
    idle: "idle";
    running: "running";
    waiting_interaction: "waiting_interaction";
  }>;
  turn_count: z.ZodOptional<z.ZodNumber>;
  pending_interaction_count: z.ZodOptional<z.ZodNumber>;
  created_at: z.ZodString;
  updated_at: z.ZodString;
  capabilities: z.ZodObject<{
    send: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    steer: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    queue: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    interrupt: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    rename: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    delete: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    fork: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    rewind: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    set_selections: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    run_command: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    input_image: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    input_audio: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    input_file: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
  }, z.core.$catchall<z.ZodObject<{
    supported: z.ZodBoolean;
    available: z.ZodBoolean;
    reason: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>>>;
  selections: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
      single: "single";
      multi: "multi";
      toggle: "toggle";
    }>;
    role: z.ZodString;
    label: z.ZodString;
    placement: z.ZodOptional<z.ZodEnum<{
      primary: "primary";
      overflow: "overflow";
    }>>;
    tone: z.ZodOptional<z.ZodEnum<{
      success: "success";
      default: "default";
      accent: "accent";
      warning: "warning";
      danger: "danger";
    }>>;
    disabled: z.ZodOptional<z.ZodBoolean>;
    disabled_reason: z.ZodOptional<z.ZodString>;
    value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
    values: z.ZodOptional<z.ZodArray<z.ZodString>>;
    options: z.ZodOptional<z.ZodArray<z.ZodObject<{
      value: z.ZodString;
      label: z.ZodString;
      short_label: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      group: z.ZodOptional<z.ZodString>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  commands: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    title: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    source: z.ZodOptional<z.ZodString>;
    execution: z.ZodEnum<{
      turn: "turn";
      action: "action";
    }>;
    args: z.ZodOptional<z.ZodObject<{
      mode: z.ZodEnum<{
        optional: "optional";
        required: "required";
        none: "none";
      }>;
      placeholder: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    disabled: z.ZodOptional<z.ZodBoolean>;
    disabled_reason: z.ZodOptional<z.ZodString>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  actions: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    label: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    kind: z.ZodEnum<{
      button: "button";
      text_input: "text_input";
    }>;
    tone: z.ZodOptional<z.ZodEnum<{
      success: "success";
      default: "default";
      accent: "accent";
      warning: "warning";
      danger: "danger";
    }>>;
    confirm: z.ZodOptional<z.ZodString>;
    placeholder: z.ZodOptional<z.ZodString>;
    initial_value: z.ZodOptional<z.ZodString>;
    disabled: z.ZodOptional<z.ZodBoolean>;
    disabled_reason: z.ZodOptional<z.ZodString>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  usage: z.ZodOptional<z.ZodObject<{
    context_used_tokens: z.ZodOptional<z.ZodNumber>;
    context_limit_tokens: z.ZodOptional<z.ZodNumber>;
    input_tokens: z.ZodOptional<z.ZodNumber>;
    output_tokens: z.ZodOptional<z.ZodNumber>;
    cost_usd: z.ZodOptional<z.ZodNumber>;
  }, z.core.$strip>>;
  forked_from: z.ZodOptional<z.ZodObject<{
    session_id: z.ZodString;
    turn_id: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>>;
  ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
type Session = z.infer<typeof SessionSchema>;
declare const ContentPartSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  type: z.ZodLiteral<"text">;
  text: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"file_ref">;
  path: z.ZodString;
  label: z.ZodOptional<z.ZodString>;
  start_line: z.ZodOptional<z.ZodNumber>;
  end_line: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"attachment">;
  path: z.ZodString;
  media_type: z.ZodOptional<z.ZodString>;
  name: z.ZodOptional<z.ZodString>;
  size_bytes: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"snippet">;
  text: z.ZodString;
  language: z.ZodOptional<z.ZodString>;
  source_path: z.ZodOptional<z.ZodString>;
}, z.core.$strip>], "type">;
type ContentPart = z.infer<typeof ContentPartSchema>;
declare const CommandInvocationSchema: z.ZodObject<{
  id: z.ZodString;
  name: z.ZodString;
  args: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
type CommandInvocation = z.infer<typeof CommandInvocationSchema>;
declare const SlotKindSchema: z.ZodEnum<{
  timeline: "timeline";
  document: "document";
  checklist: "checklist";
  log: "log";
}>;
type SlotKind = z.infer<typeof SlotKindSchema>;
declare const SlotSummarySchema: z.ZodObject<{
  id: z.ZodString;
  kind: z.ZodEnum<{
    timeline: "timeline";
    document: "document";
    checklist: "checklist";
    log: "log";
  }>;
  role: z.ZodString;
  title: z.ZodString;
  status: z.ZodEnum<{
    cancelled: "cancelled";
    ready: "ready";
    running: "running";
    waiting_interaction: "waiting_interaction";
    completed: "completed";
    failed: "failed";
  }>;
  summary: z.ZodOptional<z.ZodString>;
  parent_turn_id: z.ZodOptional<z.ZodString>;
  parent_item_id: z.ZodOptional<z.ZodString>;
  capabilities: z.ZodOptional<z.ZodObject<{
    interrupt: z.ZodOptional<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    send: z.ZodOptional<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    steer: z.ZodOptional<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
  }, z.core.$strip>>;
  updated_at: z.ZodString;
  ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
type SlotSummary = z.infer<typeof SlotSummarySchema>;
declare const SlotSnapshotSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  kind: z.ZodLiteral<"timeline">;
  slot: z.ZodObject<{
    id: z.ZodString;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    kind: z.ZodLiteral<"timeline">;
  }, z.core.$strip>;
  epoch: z.ZodString;
  turns: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    status: z.ZodEnum<{
      error: "error";
      running: "running";
      completed: "completed";
      interrupted: "interrupted";
    }>;
    started_at: z.ZodString;
    ended_at: z.ZodOptional<z.ZodString>;
    error: z.ZodOptional<z.ZodObject<{
      code: z.ZodString;
      message: z.ZodString;
      retryable: z.ZodBoolean;
    }, z.core.$strip>>;
    checkpoint: z.ZodOptional<z.ZodObject<{
      files_restorable: z.ZodBoolean;
    }, z.core.$strip>>;
    items: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
      type: z.ZodLiteral<"user">;
      client_msg_id: z.ZodOptional<z.ZodString>;
      command: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        args: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"message">;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"thinking">;
      text: z.ZodString;
      redacted: z.ZodOptional<z.ZodBoolean>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"tool">;
      title: z.ZodString;
      kind: z.ZodEnum<{
        delete: "delete";
        read: "read";
        edit: "edit";
        write: "write";
        execute: "execute";
        search: "search";
        fetch: "fetch";
        mcp: "mcp";
        other: "other";
      }>;
      status: z.ZodEnum<{
        pending: "pending";
        in_progress: "in_progress";
        completed: "completed";
        failed: "failed";
      }>;
      input: z.ZodOptional<z.ZodUnknown>;
      output: z.ZodOptional<z.ZodUnknown>;
      locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>>>;
      diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        old_text: z.ZodOptional<z.ZodString>;
        new_text: z.ZodString;
      }, z.core.$strip>>>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"slot_ref">;
      slot_id: z.ZodString;
      role: z.ZodOptional<z.ZodString>;
      title: z.ZodString;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"notice">;
      kind: z.ZodString;
      title: z.ZodString;
      detail: z.ZodOptional<z.ZodString>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodTemplateLiteral<`custom:${string}`>;
      title: z.ZodString;
      data: z.ZodUnknown;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>]>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  has_more: z.ZodBoolean;
}, z.core.$strip>, z.ZodObject<{
  kind: z.ZodLiteral<"document">;
  slot: z.ZodObject<{
    id: z.ZodString;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    kind: z.ZodLiteral<"document">;
  }, z.core.$strip>;
  mime_type: z.ZodString;
  content: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
  kind: z.ZodLiteral<"checklist">;
  slot: z.ZodObject<{
    id: z.ZodString;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    kind: z.ZodLiteral<"checklist">;
  }, z.core.$strip>;
  entries: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    text: z.ZodString;
    status: z.ZodEnum<{
      pending: "pending";
      in_progress: "in_progress";
      completed: "completed";
      failed: "failed";
      skipped: "skipped";
    }>;
  }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
  kind: z.ZodLiteral<"log">;
  slot: z.ZodObject<{
    id: z.ZodString;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    kind: z.ZodLiteral<"log">;
  }, z.core.$strip>;
  text: z.ZodString;
  truncated: z.ZodOptional<z.ZodBoolean>;
  exit_code: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip>], "kind">;
type SlotSnapshot = z.infer<typeof SlotSnapshotSchema>;
declare const SnapshotSchema: z.ZodObject<{
  session: z.ZodObject<{
    id: z.ZodString;
    agent: z.ZodObject<{
      id: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      version: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    native_session_id: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    cwd: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<{
      error: "error";
      idle: "idle";
      running: "running";
      waiting_interaction: "waiting_interaction";
    }>;
    turn_count: z.ZodOptional<z.ZodNumber>;
    pending_interaction_count: z.ZodOptional<z.ZodNumber>;
    created_at: z.ZodString;
    updated_at: z.ZodString;
    capabilities: z.ZodObject<{
      send: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      steer: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      queue: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      interrupt: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rename: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      delete: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      fork: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rewind: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      set_selections: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      run_command: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_image: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_audio: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_file: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    selections: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        single: "single";
        multi: "multi";
        toggle: "toggle";
      }>;
      role: z.ZodString;
      label: z.ZodString;
      placement: z.ZodOptional<z.ZodEnum<{
        primary: "primary";
        overflow: "overflow";
      }>>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
      values: z.ZodOptional<z.ZodArray<z.ZodString>>;
      options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        short_label: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
      }, z.core.$strip>>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    commands: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      source: z.ZodOptional<z.ZodString>;
      execution: z.ZodEnum<{
        turn: "turn";
        action: "action";
      }>;
      args: z.ZodOptional<z.ZodObject<{
        mode: z.ZodEnum<{
          optional: "optional";
          required: "required";
          none: "none";
        }>;
        placeholder: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    actions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
      kind: z.ZodEnum<{
        button: "button";
        text_input: "text_input";
      }>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    usage: z.ZodOptional<z.ZodObject<{
      context_used_tokens: z.ZodOptional<z.ZodNumber>;
      context_limit_tokens: z.ZodOptional<z.ZodNumber>;
      input_tokens: z.ZodOptional<z.ZodNumber>;
      output_tokens: z.ZodOptional<z.ZodNumber>;
      cost_usd: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    forked_from: z.ZodOptional<z.ZodObject<{
      session_id: z.ZodString;
      turn_id: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
  load: z.ZodObject<{
    state: z.ZodEnum<{
      ready: "ready";
      failed: "failed";
      loading: "loading";
    }>;
    error: z.ZodOptional<z.ZodObject<{
      code: z.ZodString;
      message: z.ZodString;
      retryable: z.ZodBoolean;
    }, z.core.$strip>>;
  }, z.core.$strip>;
  epoch: z.ZodString;
  turns: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    status: z.ZodEnum<{
      error: "error";
      running: "running";
      completed: "completed";
      interrupted: "interrupted";
    }>;
    started_at: z.ZodString;
    ended_at: z.ZodOptional<z.ZodString>;
    error: z.ZodOptional<z.ZodObject<{
      code: z.ZodString;
      message: z.ZodString;
      retryable: z.ZodBoolean;
    }, z.core.$strip>>;
    checkpoint: z.ZodOptional<z.ZodObject<{
      files_restorable: z.ZodBoolean;
    }, z.core.$strip>>;
    items: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
      type: z.ZodLiteral<"user">;
      client_msg_id: z.ZodOptional<z.ZodString>;
      command: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        args: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"message">;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"thinking">;
      text: z.ZodString;
      redacted: z.ZodOptional<z.ZodBoolean>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"tool">;
      title: z.ZodString;
      kind: z.ZodEnum<{
        delete: "delete";
        read: "read";
        edit: "edit";
        write: "write";
        execute: "execute";
        search: "search";
        fetch: "fetch";
        mcp: "mcp";
        other: "other";
      }>;
      status: z.ZodEnum<{
        pending: "pending";
        in_progress: "in_progress";
        completed: "completed";
        failed: "failed";
      }>;
      input: z.ZodOptional<z.ZodUnknown>;
      output: z.ZodOptional<z.ZodUnknown>;
      locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>>>;
      diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        old_text: z.ZodOptional<z.ZodString>;
        new_text: z.ZodString;
      }, z.core.$strip>>>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"slot_ref">;
      slot_id: z.ZodString;
      role: z.ZodOptional<z.ZodString>;
      title: z.ZodString;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"notice">;
      kind: z.ZodString;
      title: z.ZodString;
      detail: z.ZodOptional<z.ZodString>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodTemplateLiteral<`custom:${string}`>;
      title: z.ZodString;
      data: z.ZodUnknown;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>]>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  has_more: z.ZodBoolean;
  queued: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    client_msg_id: z.ZodOptional<z.ZodString>;
    parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      type: z.ZodLiteral<"text">;
      text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"file_ref">;
      path: z.ZodString;
      label: z.ZodOptional<z.ZodString>;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"attachment">;
      path: z.ZodString;
      media_type: z.ZodOptional<z.ZodString>;
      name: z.ZodOptional<z.ZodString>;
      size_bytes: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"snippet">;
      text: z.ZodString;
      language: z.ZodOptional<z.ZodString>;
      source_path: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "type">>;
    command: z.ZodOptional<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      args: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    created_at: z.ZodString;
  }, z.core.$strip>>;
  interactions: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    role: z.ZodString;
    blocking: z.ZodBoolean;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    badge: z.ZodOptional<z.ZodObject<{
      label: z.ZodString;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
    }, z.core.$strip>>;
    metrics: z.ZodOptional<z.ZodArray<z.ZodObject<{
      label: z.ZodString;
      value: z.ZodString;
    }, z.core.$strip>>>;
    slot_id: z.ZodOptional<z.ZodString>;
    turn_id: z.ZodOptional<z.ZodString>;
    item_id: z.ZodOptional<z.ZodString>;
    actions: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"button">;
      label: z.ZodString;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"text_input">;
      label: z.ZodString;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      submit_label: z.ZodOptional<z.ZodString>;
      multiline: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"form">;
      label: z.ZodString;
      fields: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        required: z.ZodOptional<z.ZodBoolean>;
        input: z.ZodDiscriminatedUnion<[z.ZodObject<{
          type: z.ZodLiteral<"text">;
          placeholder: z.ZodOptional<z.ZodString>;
          secret: z.ZodOptional<z.ZodBoolean>;
          default_value: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"single_select">;
          options: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            description: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>>;
          allow_custom: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"multi_select">;
          options: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            description: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>>;
          allow_custom: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>], "type">;
      }, z.core.$strip>>;
      submit_label: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"open_url">;
      label: z.ZodString;
      url: z.ZodString;
      confirm_label: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "kind">>;
    created_at: z.ZodString;
    expires_at: z.ZodOptional<z.ZodString>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  slots: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
      timeline: "timeline";
      document: "document";
      checklist: "checklist";
      log: "log";
    }>;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
}, z.core.$strip>;
type Snapshot = z.infer<typeof SnapshotSchema>;
declare const TimelineSliceSchema: z.ZodObject<{
  epoch: z.ZodString;
  turns: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    status: z.ZodEnum<{
      error: "error";
      running: "running";
      completed: "completed";
      interrupted: "interrupted";
    }>;
    started_at: z.ZodString;
    ended_at: z.ZodOptional<z.ZodString>;
    error: z.ZodOptional<z.ZodObject<{
      code: z.ZodString;
      message: z.ZodString;
      retryable: z.ZodBoolean;
    }, z.core.$strip>>;
    checkpoint: z.ZodOptional<z.ZodObject<{
      files_restorable: z.ZodBoolean;
    }, z.core.$strip>>;
    items: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
      type: z.ZodLiteral<"user">;
      client_msg_id: z.ZodOptional<z.ZodString>;
      command: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        args: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"message">;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"thinking">;
      text: z.ZodString;
      redacted: z.ZodOptional<z.ZodBoolean>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"tool">;
      title: z.ZodString;
      kind: z.ZodEnum<{
        delete: "delete";
        read: "read";
        edit: "edit";
        write: "write";
        execute: "execute";
        search: "search";
        fetch: "fetch";
        mcp: "mcp";
        other: "other";
      }>;
      status: z.ZodEnum<{
        pending: "pending";
        in_progress: "in_progress";
        completed: "completed";
        failed: "failed";
      }>;
      input: z.ZodOptional<z.ZodUnknown>;
      output: z.ZodOptional<z.ZodUnknown>;
      locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>>>;
      diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        old_text: z.ZodOptional<z.ZodString>;
        new_text: z.ZodString;
      }, z.core.$strip>>>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"slot_ref">;
      slot_id: z.ZodString;
      role: z.ZodOptional<z.ZodString>;
      title: z.ZodString;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"notice">;
      kind: z.ZodString;
      title: z.ZodString;
      detail: z.ZodOptional<z.ZodString>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodTemplateLiteral<`custom:${string}`>;
      title: z.ZodString;
      data: z.ZodUnknown;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>]>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  has_more: z.ZodBoolean;
}, z.core.$strip>;
type TimelineSlice = z.infer<typeof TimelineSliceSchema>;
declare const SendResultSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  outcome: z.ZodLiteral<"started">;
  turn_id: z.ZodString;
  item_id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
  outcome: z.ZodLiteral<"steered">;
  turn_id: z.ZodString;
  item_id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
  outcome: z.ZodLiteral<"queued">;
  queue_id: z.ZodString;
}, z.core.$strip>], "outcome">;
type SendResult = z.infer<typeof SendResultSchema>;
declare const AgentsWatchEventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  type: z.ZodLiteral<"agents_snapshot">;
  agents: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    version: z.ZodOptional<z.ZodString>;
    protocol_version: z.ZodLiteral<"0.1">;
    status: z.ZodEnum<{
      unauthenticated: "unauthenticated";
      error: "error";
      ready: "ready";
      starting: "starting";
    }>;
    error_message: z.ZodOptional<z.ZodString>;
    auth: z.ZodObject<{
      status: z.ZodEnum<{
        unauthenticated: "unauthenticated";
        authenticated: "authenticated";
        expired: "expired";
      }>;
      account_label: z.ZodOptional<z.ZodString>;
      methods: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"oauth_url">;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"device_code">;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"api_key">;
        label: z.ZodString;
        fields: z.ZodArray<z.ZodObject<{
          id: z.ZodString;
          label: z.ZodString;
          description: z.ZodOptional<z.ZodString>;
          required: z.ZodOptional<z.ZodBoolean>;
          input: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"text">;
            placeholder: z.ZodOptional<z.ZodString>;
            secret: z.ZodOptional<z.ZodBoolean>;
            default_value: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>, z.ZodObject<{
            type: z.ZodLiteral<"single_select">;
            options: z.ZodArray<z.ZodObject<{
              value: z.ZodString;
              label: z.ZodString;
              description: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            allow_custom: z.ZodOptional<z.ZodBoolean>;
          }, z.core.$strip>, z.ZodObject<{
            type: z.ZodLiteral<"multi_select">;
            options: z.ZodArray<z.ZodObject<{
              value: z.ZodString;
              label: z.ZodString;
              description: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            allow_custom: z.ZodOptional<z.ZodBoolean>;
          }, z.core.$strip>], "type">;
        }, z.core.$strip>>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"external_cli">;
        label: z.ZodString;
        command_hint: z.ZodString;
      }, z.core.$strip>], "kind">>;
    }, z.core.$strip>;
    capabilities: z.ZodObject<{
      create_session: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      get_sessions: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      watch_sessions: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      inspect_context: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"agent_upsert">;
  agent: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    version: z.ZodOptional<z.ZodString>;
    protocol_version: z.ZodLiteral<"0.1">;
    status: z.ZodEnum<{
      unauthenticated: "unauthenticated";
      error: "error";
      ready: "ready";
      starting: "starting";
    }>;
    error_message: z.ZodOptional<z.ZodString>;
    auth: z.ZodObject<{
      status: z.ZodEnum<{
        unauthenticated: "unauthenticated";
        authenticated: "authenticated";
        expired: "expired";
      }>;
      account_label: z.ZodOptional<z.ZodString>;
      methods: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"oauth_url">;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"device_code">;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"api_key">;
        label: z.ZodString;
        fields: z.ZodArray<z.ZodObject<{
          id: z.ZodString;
          label: z.ZodString;
          description: z.ZodOptional<z.ZodString>;
          required: z.ZodOptional<z.ZodBoolean>;
          input: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"text">;
            placeholder: z.ZodOptional<z.ZodString>;
            secret: z.ZodOptional<z.ZodBoolean>;
            default_value: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>, z.ZodObject<{
            type: z.ZodLiteral<"single_select">;
            options: z.ZodArray<z.ZodObject<{
              value: z.ZodString;
              label: z.ZodString;
              description: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            allow_custom: z.ZodOptional<z.ZodBoolean>;
          }, z.core.$strip>, z.ZodObject<{
            type: z.ZodLiteral<"multi_select">;
            options: z.ZodArray<z.ZodObject<{
              value: z.ZodString;
              label: z.ZodString;
              description: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            allow_custom: z.ZodOptional<z.ZodBoolean>;
          }, z.core.$strip>], "type">;
        }, z.core.$strip>>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"external_cli">;
        label: z.ZodString;
        command_hint: z.ZodString;
      }, z.core.$strip>], "kind">>;
    }, z.core.$strip>;
    capabilities: z.ZodObject<{
      create_session: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      get_sessions: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      watch_sessions: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      inspect_context: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"agent_deleted">;
  agent_id: z.ZodString;
}, z.core.$strip>], "type">;
type AgentsWatchEvent = z.infer<typeof AgentsWatchEventSchema>;
declare const SessionsWatchEventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  type: z.ZodLiteral<"sessions_snapshot">;
  sessions: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    agent: z.ZodObject<{
      id: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      version: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    native_session_id: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    cwd: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<{
      error: "error";
      idle: "idle";
      running: "running";
      waiting_interaction: "waiting_interaction";
    }>;
    turn_count: z.ZodOptional<z.ZodNumber>;
    pending_interaction_count: z.ZodOptional<z.ZodNumber>;
    created_at: z.ZodString;
    updated_at: z.ZodString;
    capabilities: z.ZodObject<{
      send: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      steer: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      queue: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      interrupt: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rename: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      delete: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      fork: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rewind: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      set_selections: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      run_command: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_image: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_audio: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_file: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    selections: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        single: "single";
        multi: "multi";
        toggle: "toggle";
      }>;
      role: z.ZodString;
      label: z.ZodString;
      placement: z.ZodOptional<z.ZodEnum<{
        primary: "primary";
        overflow: "overflow";
      }>>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
      values: z.ZodOptional<z.ZodArray<z.ZodString>>;
      options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        short_label: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
      }, z.core.$strip>>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    commands: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      source: z.ZodOptional<z.ZodString>;
      execution: z.ZodEnum<{
        turn: "turn";
        action: "action";
      }>;
      args: z.ZodOptional<z.ZodObject<{
        mode: z.ZodEnum<{
          optional: "optional";
          required: "required";
          none: "none";
        }>;
        placeholder: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    actions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
      kind: z.ZodEnum<{
        button: "button";
        text_input: "text_input";
      }>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    usage: z.ZodOptional<z.ZodObject<{
      context_used_tokens: z.ZodOptional<z.ZodNumber>;
      context_limit_tokens: z.ZodOptional<z.ZodNumber>;
      input_tokens: z.ZodOptional<z.ZodNumber>;
      output_tokens: z.ZodOptional<z.ZodNumber>;
      cost_usd: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    forked_from: z.ZodOptional<z.ZodObject<{
      session_id: z.ZodString;
      turn_id: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"session_upsert">;
  session: z.ZodObject<{
    id: z.ZodString;
    agent: z.ZodObject<{
      id: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      version: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    native_session_id: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    cwd: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<{
      error: "error";
      idle: "idle";
      running: "running";
      waiting_interaction: "waiting_interaction";
    }>;
    turn_count: z.ZodOptional<z.ZodNumber>;
    pending_interaction_count: z.ZodOptional<z.ZodNumber>;
    created_at: z.ZodString;
    updated_at: z.ZodString;
    capabilities: z.ZodObject<{
      send: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      steer: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      queue: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      interrupt: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rename: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      delete: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      fork: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rewind: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      set_selections: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      run_command: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_image: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_audio: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_file: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    selections: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        single: "single";
        multi: "multi";
        toggle: "toggle";
      }>;
      role: z.ZodString;
      label: z.ZodString;
      placement: z.ZodOptional<z.ZodEnum<{
        primary: "primary";
        overflow: "overflow";
      }>>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
      values: z.ZodOptional<z.ZodArray<z.ZodString>>;
      options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        short_label: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
      }, z.core.$strip>>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    commands: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      source: z.ZodOptional<z.ZodString>;
      execution: z.ZodEnum<{
        turn: "turn";
        action: "action";
      }>;
      args: z.ZodOptional<z.ZodObject<{
        mode: z.ZodEnum<{
          optional: "optional";
          required: "required";
          none: "none";
        }>;
        placeholder: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    actions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
      kind: z.ZodEnum<{
        button: "button";
        text_input: "text_input";
      }>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    usage: z.ZodOptional<z.ZodObject<{
      context_used_tokens: z.ZodOptional<z.ZodNumber>;
      context_limit_tokens: z.ZodOptional<z.ZodNumber>;
      input_tokens: z.ZodOptional<z.ZodNumber>;
      output_tokens: z.ZodOptional<z.ZodNumber>;
      cost_usd: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    forked_from: z.ZodOptional<z.ZodObject<{
      session_id: z.ZodString;
      turn_id: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"session_deleted">;
  session_id: z.ZodString;
}, z.core.$strip>], "type">;
type SessionsWatchEvent = z.infer<typeof SessionsWatchEventSchema>;
declare const WatchEventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  type: z.ZodLiteral<"snapshot">;
  snapshot: z.ZodObject<{
    session: z.ZodObject<{
      id: z.ZodString;
      agent: z.ZodObject<{
        id: z.ZodString;
        title: z.ZodOptional<z.ZodString>;
        version: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      native_session_id: z.ZodOptional<z.ZodString>;
      title: z.ZodString;
      summary: z.ZodOptional<z.ZodString>;
      cwd: z.ZodOptional<z.ZodString>;
      branch: z.ZodOptional<z.ZodString>;
      status: z.ZodEnum<{
        error: "error";
        idle: "idle";
        running: "running";
        waiting_interaction: "waiting_interaction";
      }>;
      turn_count: z.ZodOptional<z.ZodNumber>;
      pending_interaction_count: z.ZodOptional<z.ZodNumber>;
      created_at: z.ZodString;
      updated_at: z.ZodString;
      capabilities: z.ZodObject<{
        send: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        steer: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        queue: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        interrupt: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        rename: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        delete: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        fork: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        rewind: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        set_selections: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        run_command: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        input_image: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        input_audio: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
        input_file: z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>;
      }, z.core.$catchall<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>>;
      selections: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodEnum<{
          single: "single";
          multi: "multi";
          toggle: "toggle";
        }>;
        role: z.ZodString;
        label: z.ZodString;
        placement: z.ZodOptional<z.ZodEnum<{
          primary: "primary";
          overflow: "overflow";
        }>>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        disabled: z.ZodOptional<z.ZodBoolean>;
        disabled_reason: z.ZodOptional<z.ZodString>;
        value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
        values: z.ZodOptional<z.ZodArray<z.ZodString>>;
        options: z.ZodOptional<z.ZodArray<z.ZodObject<{
          value: z.ZodString;
          label: z.ZodString;
          short_label: z.ZodOptional<z.ZodString>;
          description: z.ZodOptional<z.ZodString>;
          group: z.ZodOptional<z.ZodString>;
          tone: z.ZodOptional<z.ZodEnum<{
            success: "success";
            default: "default";
            accent: "accent";
            warning: "warning";
            danger: "danger";
          }>>;
          badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
        }, z.core.$strip>>>;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>>;
      commands: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        title: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        source: z.ZodOptional<z.ZodString>;
        execution: z.ZodEnum<{
          turn: "turn";
          action: "action";
        }>;
        args: z.ZodOptional<z.ZodObject<{
          mode: z.ZodEnum<{
            optional: "optional";
            required: "required";
            none: "none";
          }>;
          placeholder: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        disabled: z.ZodOptional<z.ZodBoolean>;
        disabled_reason: z.ZodOptional<z.ZodString>;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>>;
      actions: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        kind: z.ZodEnum<{
          button: "button";
          text_input: "text_input";
        }>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        confirm: z.ZodOptional<z.ZodString>;
        placeholder: z.ZodOptional<z.ZodString>;
        initial_value: z.ZodOptional<z.ZodString>;
        disabled: z.ZodOptional<z.ZodBoolean>;
        disabled_reason: z.ZodOptional<z.ZodString>;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>>;
      usage: z.ZodOptional<z.ZodObject<{
        context_used_tokens: z.ZodOptional<z.ZodNumber>;
        context_limit_tokens: z.ZodOptional<z.ZodNumber>;
        input_tokens: z.ZodOptional<z.ZodNumber>;
        output_tokens: z.ZodOptional<z.ZodNumber>;
        cost_usd: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>>;
      forked_from: z.ZodOptional<z.ZodObject<{
        session_id: z.ZodString;
        turn_id: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>;
    load: z.ZodObject<{
      state: z.ZodEnum<{
        ready: "ready";
        failed: "failed";
        loading: "loading";
      }>;
      error: z.ZodOptional<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
        retryable: z.ZodBoolean;
      }, z.core.$strip>>;
    }, z.core.$strip>;
    epoch: z.ZodString;
    turns: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      status: z.ZodEnum<{
        error: "error";
        running: "running";
        completed: "completed";
        interrupted: "interrupted";
      }>;
      started_at: z.ZodString;
      ended_at: z.ZodOptional<z.ZodString>;
      error: z.ZodOptional<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
        retryable: z.ZodBoolean;
      }, z.core.$strip>>;
      checkpoint: z.ZodOptional<z.ZodObject<{
        files_restorable: z.ZodBoolean;
      }, z.core.$strip>>;
      items: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        type: z.ZodLiteral<"user">;
        client_msg_id: z.ZodOptional<z.ZodString>;
        command: z.ZodOptional<z.ZodObject<{
          id: z.ZodString;
          name: z.ZodString;
          args: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
          type: z.ZodLiteral<"text">;
          text: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"file_ref">;
          path: z.ZodString;
          label: z.ZodOptional<z.ZodString>;
          start_line: z.ZodOptional<z.ZodNumber>;
          end_line: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"attachment">;
          path: z.ZodString;
          media_type: z.ZodOptional<z.ZodString>;
          name: z.ZodOptional<z.ZodString>;
          size_bytes: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"snippet">;
          text: z.ZodString;
          language: z.ZodOptional<z.ZodString>;
          source_path: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>], "type">>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"message">;
        parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
          type: z.ZodLiteral<"text">;
          text: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"file_ref">;
          path: z.ZodString;
          label: z.ZodOptional<z.ZodString>;
          start_line: z.ZodOptional<z.ZodNumber>;
          end_line: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"attachment">;
          path: z.ZodString;
          media_type: z.ZodOptional<z.ZodString>;
          name: z.ZodOptional<z.ZodString>;
          size_bytes: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"snippet">;
          text: z.ZodString;
          language: z.ZodOptional<z.ZodString>;
          source_path: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>], "type">>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"thinking">;
        text: z.ZodString;
        redacted: z.ZodOptional<z.ZodBoolean>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"tool">;
        title: z.ZodString;
        kind: z.ZodEnum<{
          delete: "delete";
          read: "read";
          edit: "edit";
          write: "write";
          execute: "execute";
          search: "search";
          fetch: "fetch";
          mcp: "mcp";
          other: "other";
        }>;
        status: z.ZodEnum<{
          pending: "pending";
          in_progress: "in_progress";
          completed: "completed";
          failed: "failed";
        }>;
        input: z.ZodOptional<z.ZodUnknown>;
        output: z.ZodOptional<z.ZodUnknown>;
        locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
          path: z.ZodString;
          start_line: z.ZodOptional<z.ZodNumber>;
          end_line: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>>;
        diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
          path: z.ZodString;
          old_text: z.ZodOptional<z.ZodString>;
          new_text: z.ZodString;
        }, z.core.$strip>>>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"slot_ref">;
        slot_id: z.ZodString;
        role: z.ZodOptional<z.ZodString>;
        title: z.ZodString;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"notice">;
        kind: z.ZodString;
        title: z.ZodString;
        detail: z.ZodOptional<z.ZodString>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodTemplateLiteral<`custom:${string}`>;
        title: z.ZodString;
        data: z.ZodUnknown;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>]>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    has_more: z.ZodBoolean;
    queued: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      client_msg_id: z.ZodOptional<z.ZodString>;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      command: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        args: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      created_at: z.ZodString;
    }, z.core.$strip>>;
    interactions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      role: z.ZodString;
      blocking: z.ZodBoolean;
      title: z.ZodString;
      summary: z.ZodOptional<z.ZodString>;
      badge: z.ZodOptional<z.ZodObject<{
        label: z.ZodString;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
      }, z.core.$strip>>;
      metrics: z.ZodOptional<z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        value: z.ZodString;
      }, z.core.$strip>>>;
      slot_id: z.ZodOptional<z.ZodString>;
      turn_id: z.ZodOptional<z.ZodString>;
      item_id: z.ZodOptional<z.ZodString>;
      actions: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"button">;
        label: z.ZodString;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        confirm: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"text_input">;
        label: z.ZodString;
        placeholder: z.ZodOptional<z.ZodString>;
        initial_value: z.ZodOptional<z.ZodString>;
        submit_label: z.ZodOptional<z.ZodString>;
        multiline: z.ZodOptional<z.ZodBoolean>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"form">;
        label: z.ZodString;
        fields: z.ZodArray<z.ZodObject<{
          id: z.ZodString;
          label: z.ZodString;
          description: z.ZodOptional<z.ZodString>;
          required: z.ZodOptional<z.ZodBoolean>;
          input: z.ZodDiscriminatedUnion<[z.ZodObject<{
            type: z.ZodLiteral<"text">;
            placeholder: z.ZodOptional<z.ZodString>;
            secret: z.ZodOptional<z.ZodBoolean>;
            default_value: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>, z.ZodObject<{
            type: z.ZodLiteral<"single_select">;
            options: z.ZodArray<z.ZodObject<{
              value: z.ZodString;
              label: z.ZodString;
              description: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            allow_custom: z.ZodOptional<z.ZodBoolean>;
          }, z.core.$strip>, z.ZodObject<{
            type: z.ZodLiteral<"multi_select">;
            options: z.ZodArray<z.ZodObject<{
              value: z.ZodString;
              label: z.ZodString;
              description: z.ZodOptional<z.ZodString>;
            }, z.core.$strip>>;
            allow_custom: z.ZodOptional<z.ZodBoolean>;
          }, z.core.$strip>], "type">;
        }, z.core.$strip>>;
        submit_label: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>, z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodLiteral<"open_url">;
        label: z.ZodString;
        url: z.ZodString;
        confirm_label: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "kind">>;
      created_at: z.ZodString;
      expires_at: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    slots: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        timeline: "timeline";
        document: "document";
        checklist: "checklist";
        log: "log";
      }>;
      role: z.ZodString;
      title: z.ZodString;
      status: z.ZodEnum<{
        cancelled: "cancelled";
        ready: "ready";
        running: "running";
        waiting_interaction: "waiting_interaction";
        completed: "completed";
        failed: "failed";
      }>;
      summary: z.ZodOptional<z.ZodString>;
      parent_turn_id: z.ZodOptional<z.ZodString>;
      parent_item_id: z.ZodOptional<z.ZodString>;
      capabilities: z.ZodOptional<z.ZodObject<{
        interrupt: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        send: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        steer: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
      }, z.core.$strip>>;
      updated_at: z.ZodString;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"session_upsert">;
  session: z.ZodObject<{
    id: z.ZodString;
    agent: z.ZodObject<{
      id: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      version: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    native_session_id: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    cwd: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<{
      error: "error";
      idle: "idle";
      running: "running";
      waiting_interaction: "waiting_interaction";
    }>;
    turn_count: z.ZodOptional<z.ZodNumber>;
    pending_interaction_count: z.ZodOptional<z.ZodNumber>;
    created_at: z.ZodString;
    updated_at: z.ZodString;
    capabilities: z.ZodObject<{
      send: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      steer: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      queue: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      interrupt: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rename: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      delete: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      fork: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rewind: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      set_selections: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      run_command: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_image: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_audio: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_file: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    selections: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        single: "single";
        multi: "multi";
        toggle: "toggle";
      }>;
      role: z.ZodString;
      label: z.ZodString;
      placement: z.ZodOptional<z.ZodEnum<{
        primary: "primary";
        overflow: "overflow";
      }>>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
      values: z.ZodOptional<z.ZodArray<z.ZodString>>;
      options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        short_label: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
      }, z.core.$strip>>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    commands: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      source: z.ZodOptional<z.ZodString>;
      execution: z.ZodEnum<{
        turn: "turn";
        action: "action";
      }>;
      args: z.ZodOptional<z.ZodObject<{
        mode: z.ZodEnum<{
          optional: "optional";
          required: "required";
          none: "none";
        }>;
        placeholder: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    actions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
      kind: z.ZodEnum<{
        button: "button";
        text_input: "text_input";
      }>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    usage: z.ZodOptional<z.ZodObject<{
      context_used_tokens: z.ZodOptional<z.ZodNumber>;
      context_limit_tokens: z.ZodOptional<z.ZodNumber>;
      input_tokens: z.ZodOptional<z.ZodNumber>;
      output_tokens: z.ZodOptional<z.ZodNumber>;
      cost_usd: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    forked_from: z.ZodOptional<z.ZodObject<{
      session_id: z.ZodString;
      turn_id: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"session_deleted">;
  session_id: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"load_upsert">;
  load: z.ZodObject<{
    state: z.ZodEnum<{
      ready: "ready";
      failed: "failed";
      loading: "loading";
    }>;
    error: z.ZodOptional<z.ZodObject<{
      code: z.ZodString;
      message: z.ZodString;
      retryable: z.ZodBoolean;
    }, z.core.$strip>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"turn_upsert">;
  epoch: z.ZodString;
  turn: z.ZodObject<{
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    status: z.ZodEnum<{
      error: "error";
      running: "running";
      completed: "completed";
      interrupted: "interrupted";
    }>;
    started_at: z.ZodString;
    ended_at: z.ZodOptional<z.ZodString>;
    error: z.ZodOptional<z.ZodObject<{
      code: z.ZodString;
      message: z.ZodString;
      retryable: z.ZodBoolean;
    }, z.core.$strip>>;
    checkpoint: z.ZodOptional<z.ZodObject<{
      files_restorable: z.ZodBoolean;
    }, z.core.$strip>>;
    items: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
      type: z.ZodLiteral<"user">;
      client_msg_id: z.ZodOptional<z.ZodString>;
      command: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        args: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"message">;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"thinking">;
      text: z.ZodString;
      redacted: z.ZodOptional<z.ZodBoolean>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"tool">;
      title: z.ZodString;
      kind: z.ZodEnum<{
        delete: "delete";
        read: "read";
        edit: "edit";
        write: "write";
        execute: "execute";
        search: "search";
        fetch: "fetch";
        mcp: "mcp";
        other: "other";
      }>;
      status: z.ZodEnum<{
        pending: "pending";
        in_progress: "in_progress";
        completed: "completed";
        failed: "failed";
      }>;
      input: z.ZodOptional<z.ZodUnknown>;
      output: z.ZodOptional<z.ZodUnknown>;
      locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>>>;
      diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        old_text: z.ZodOptional<z.ZodString>;
        new_text: z.ZodString;
      }, z.core.$strip>>>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"slot_ref">;
      slot_id: z.ZodString;
      role: z.ZodOptional<z.ZodString>;
      title: z.ZodString;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"notice">;
      kind: z.ZodString;
      title: z.ZodString;
      detail: z.ZodOptional<z.ZodString>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodTemplateLiteral<`custom:${string}`>;
      title: z.ZodString;
      data: z.ZodUnknown;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>]>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"item_upsert">;
  epoch: z.ZodString;
  turn_id: z.ZodString;
  item: z.ZodUnion<readonly [z.ZodObject<{
    type: z.ZodLiteral<"user">;
    client_msg_id: z.ZodOptional<z.ZodString>;
    command: z.ZodOptional<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      args: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      type: z.ZodLiteral<"text">;
      text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"file_ref">;
      path: z.ZodString;
      label: z.ZodOptional<z.ZodString>;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"attachment">;
      path: z.ZodString;
      media_type: z.ZodOptional<z.ZodString>;
      name: z.ZodOptional<z.ZodString>;
      size_bytes: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"snippet">;
      text: z.ZodString;
      language: z.ZodOptional<z.ZodString>;
      source_path: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "type">>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"message">;
    parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      type: z.ZodLiteral<"text">;
      text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"file_ref">;
      path: z.ZodString;
      label: z.ZodOptional<z.ZodString>;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"attachment">;
      path: z.ZodString;
      media_type: z.ZodOptional<z.ZodString>;
      name: z.ZodOptional<z.ZodString>;
      size_bytes: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"snippet">;
      text: z.ZodString;
      language: z.ZodOptional<z.ZodString>;
      source_path: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "type">>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"thinking">;
    text: z.ZodString;
    redacted: z.ZodOptional<z.ZodBoolean>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"tool">;
    title: z.ZodString;
    kind: z.ZodEnum<{
      delete: "delete";
      read: "read";
      edit: "edit";
      write: "write";
      execute: "execute";
      search: "search";
      fetch: "fetch";
      mcp: "mcp";
      other: "other";
    }>;
    status: z.ZodEnum<{
      pending: "pending";
      in_progress: "in_progress";
      completed: "completed";
      failed: "failed";
    }>;
    input: z.ZodOptional<z.ZodUnknown>;
    output: z.ZodOptional<z.ZodUnknown>;
    locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
      path: z.ZodString;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>>;
    diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
      path: z.ZodString;
      old_text: z.ZodOptional<z.ZodString>;
      new_text: z.ZodString;
    }, z.core.$strip>>>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"slot_ref">;
    slot_id: z.ZodString;
    role: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"notice">;
    kind: z.ZodString;
    title: z.ZodString;
    detail: z.ZodOptional<z.ZodString>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodTemplateLiteral<`custom:${string}`>;
    title: z.ZodString;
    data: z.ZodUnknown;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>]>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"queued_upsert">;
  queued: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    client_msg_id: z.ZodOptional<z.ZodString>;
    parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      type: z.ZodLiteral<"text">;
      text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"file_ref">;
      path: z.ZodString;
      label: z.ZodOptional<z.ZodString>;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"attachment">;
      path: z.ZodString;
      media_type: z.ZodOptional<z.ZodString>;
      name: z.ZodOptional<z.ZodString>;
      size_bytes: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"snippet">;
      text: z.ZodString;
      language: z.ZodOptional<z.ZodString>;
      source_path: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "type">>;
    command: z.ZodOptional<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      args: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    created_at: z.ZodString;
  }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"interactions_upsert">;
  interactions: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    role: z.ZodString;
    blocking: z.ZodBoolean;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    badge: z.ZodOptional<z.ZodObject<{
      label: z.ZodString;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
    }, z.core.$strip>>;
    metrics: z.ZodOptional<z.ZodArray<z.ZodObject<{
      label: z.ZodString;
      value: z.ZodString;
    }, z.core.$strip>>>;
    slot_id: z.ZodOptional<z.ZodString>;
    turn_id: z.ZodOptional<z.ZodString>;
    item_id: z.ZodOptional<z.ZodString>;
    actions: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"button">;
      label: z.ZodString;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"text_input">;
      label: z.ZodString;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      submit_label: z.ZodOptional<z.ZodString>;
      multiline: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"form">;
      label: z.ZodString;
      fields: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        label: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        required: z.ZodOptional<z.ZodBoolean>;
        input: z.ZodDiscriminatedUnion<[z.ZodObject<{
          type: z.ZodLiteral<"text">;
          placeholder: z.ZodOptional<z.ZodString>;
          secret: z.ZodOptional<z.ZodBoolean>;
          default_value: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"single_select">;
          options: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            description: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>>;
          allow_custom: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"multi_select">;
          options: z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
            description: z.ZodOptional<z.ZodString>;
          }, z.core.$strip>>;
          allow_custom: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strip>], "type">;
      }, z.core.$strip>>;
      submit_label: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>, z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodLiteral<"open_url">;
      label: z.ZodString;
      url: z.ZodString;
      confirm_label: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "kind">>;
    created_at: z.ZodString;
    expires_at: z.ZodOptional<z.ZodString>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"slot_summary_upsert">;
  slot: z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
      timeline: "timeline";
      document: "document";
      checklist: "checklist";
      log: "log";
    }>;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"slot_deleted">;
  slot_id: z.ZodString;
}, z.core.$strip>], "type">;
type WatchEvent = z.infer<typeof WatchEventSchema>;
declare const SlotWatchEventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  type: z.ZodLiteral<"slot_snapshot">;
  snapshot: z.ZodDiscriminatedUnion<[z.ZodObject<{
    kind: z.ZodLiteral<"timeline">;
    slot: z.ZodObject<{
      id: z.ZodString;
      role: z.ZodString;
      title: z.ZodString;
      status: z.ZodEnum<{
        cancelled: "cancelled";
        ready: "ready";
        running: "running";
        waiting_interaction: "waiting_interaction";
        completed: "completed";
        failed: "failed";
      }>;
      summary: z.ZodOptional<z.ZodString>;
      parent_turn_id: z.ZodOptional<z.ZodString>;
      parent_item_id: z.ZodOptional<z.ZodString>;
      capabilities: z.ZodOptional<z.ZodObject<{
        interrupt: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        send: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        steer: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
      }, z.core.$strip>>;
      updated_at: z.ZodString;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      kind: z.ZodLiteral<"timeline">;
    }, z.core.$strip>;
    epoch: z.ZodString;
    turns: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      status: z.ZodEnum<{
        error: "error";
        running: "running";
        completed: "completed";
        interrupted: "interrupted";
      }>;
      started_at: z.ZodString;
      ended_at: z.ZodOptional<z.ZodString>;
      error: z.ZodOptional<z.ZodObject<{
        code: z.ZodString;
        message: z.ZodString;
        retryable: z.ZodBoolean;
      }, z.core.$strip>>;
      checkpoint: z.ZodOptional<z.ZodObject<{
        files_restorable: z.ZodBoolean;
      }, z.core.$strip>>;
      items: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
        type: z.ZodLiteral<"user">;
        client_msg_id: z.ZodOptional<z.ZodString>;
        command: z.ZodOptional<z.ZodObject<{
          id: z.ZodString;
          name: z.ZodString;
          args: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
          type: z.ZodLiteral<"text">;
          text: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"file_ref">;
          path: z.ZodString;
          label: z.ZodOptional<z.ZodString>;
          start_line: z.ZodOptional<z.ZodNumber>;
          end_line: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"attachment">;
          path: z.ZodString;
          media_type: z.ZodOptional<z.ZodString>;
          name: z.ZodOptional<z.ZodString>;
          size_bytes: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"snippet">;
          text: z.ZodString;
          language: z.ZodOptional<z.ZodString>;
          source_path: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>], "type">>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"message">;
        parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
          type: z.ZodLiteral<"text">;
          text: z.ZodString;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"file_ref">;
          path: z.ZodString;
          label: z.ZodOptional<z.ZodString>;
          start_line: z.ZodOptional<z.ZodNumber>;
          end_line: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"attachment">;
          path: z.ZodString;
          media_type: z.ZodOptional<z.ZodString>;
          name: z.ZodOptional<z.ZodString>;
          size_bytes: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>, z.ZodObject<{
          type: z.ZodLiteral<"snippet">;
          text: z.ZodString;
          language: z.ZodOptional<z.ZodString>;
          source_path: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>], "type">>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"thinking">;
        text: z.ZodString;
        redacted: z.ZodOptional<z.ZodBoolean>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"tool">;
        title: z.ZodString;
        kind: z.ZodEnum<{
          delete: "delete";
          read: "read";
          edit: "edit";
          write: "write";
          execute: "execute";
          search: "search";
          fetch: "fetch";
          mcp: "mcp";
          other: "other";
        }>;
        status: z.ZodEnum<{
          pending: "pending";
          in_progress: "in_progress";
          completed: "completed";
          failed: "failed";
        }>;
        input: z.ZodOptional<z.ZodUnknown>;
        output: z.ZodOptional<z.ZodUnknown>;
        locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
          path: z.ZodString;
          start_line: z.ZodOptional<z.ZodNumber>;
          end_line: z.ZodOptional<z.ZodNumber>;
        }, z.core.$strip>>>;
        diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
          path: z.ZodString;
          old_text: z.ZodOptional<z.ZodString>;
          new_text: z.ZodString;
        }, z.core.$strip>>>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"slot_ref">;
        slot_id: z.ZodString;
        role: z.ZodOptional<z.ZodString>;
        title: z.ZodString;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"notice">;
        kind: z.ZodString;
        title: z.ZodString;
        detail: z.ZodOptional<z.ZodString>;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodTemplateLiteral<`custom:${string}`>;
        title: z.ZodString;
        data: z.ZodUnknown;
        id: z.ZodString;
        stable_id: z.ZodOptional<z.ZodString>;
        seq: z.ZodNumber;
        ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      }, z.core.$strip>]>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    has_more: z.ZodBoolean;
  }, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"document">;
    slot: z.ZodObject<{
      id: z.ZodString;
      role: z.ZodString;
      title: z.ZodString;
      status: z.ZodEnum<{
        cancelled: "cancelled";
        ready: "ready";
        running: "running";
        waiting_interaction: "waiting_interaction";
        completed: "completed";
        failed: "failed";
      }>;
      summary: z.ZodOptional<z.ZodString>;
      parent_turn_id: z.ZodOptional<z.ZodString>;
      parent_item_id: z.ZodOptional<z.ZodString>;
      capabilities: z.ZodOptional<z.ZodObject<{
        interrupt: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        send: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        steer: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
      }, z.core.$strip>>;
      updated_at: z.ZodString;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      kind: z.ZodLiteral<"document">;
    }, z.core.$strip>;
    mime_type: z.ZodString;
    content: z.ZodString;
  }, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"checklist">;
    slot: z.ZodObject<{
      id: z.ZodString;
      role: z.ZodString;
      title: z.ZodString;
      status: z.ZodEnum<{
        cancelled: "cancelled";
        ready: "ready";
        running: "running";
        waiting_interaction: "waiting_interaction";
        completed: "completed";
        failed: "failed";
      }>;
      summary: z.ZodOptional<z.ZodString>;
      parent_turn_id: z.ZodOptional<z.ZodString>;
      parent_item_id: z.ZodOptional<z.ZodString>;
      capabilities: z.ZodOptional<z.ZodObject<{
        interrupt: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        send: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        steer: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
      }, z.core.$strip>>;
      updated_at: z.ZodString;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      kind: z.ZodLiteral<"checklist">;
    }, z.core.$strip>;
    entries: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      text: z.ZodString;
      status: z.ZodEnum<{
        pending: "pending";
        in_progress: "in_progress";
        completed: "completed";
        failed: "failed";
        skipped: "skipped";
      }>;
    }, z.core.$strip>>;
  }, z.core.$strip>, z.ZodObject<{
    kind: z.ZodLiteral<"log">;
    slot: z.ZodObject<{
      id: z.ZodString;
      role: z.ZodString;
      title: z.ZodString;
      status: z.ZodEnum<{
        cancelled: "cancelled";
        ready: "ready";
        running: "running";
        waiting_interaction: "waiting_interaction";
        completed: "completed";
        failed: "failed";
      }>;
      summary: z.ZodOptional<z.ZodString>;
      parent_turn_id: z.ZodOptional<z.ZodString>;
      parent_item_id: z.ZodOptional<z.ZodString>;
      capabilities: z.ZodOptional<z.ZodObject<{
        interrupt: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        send: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
        steer: z.ZodOptional<z.ZodObject<{
          supported: z.ZodBoolean;
          available: z.ZodBoolean;
          reason: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>;
      }, z.core.$strip>>;
      updated_at: z.ZodString;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
      kind: z.ZodLiteral<"log">;
    }, z.core.$strip>;
    text: z.ZodString;
    truncated: z.ZodOptional<z.ZodBoolean>;
    exit_code: z.ZodOptional<z.ZodNumber>;
  }, z.core.$strip>], "kind">;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"slot_summary_upsert">;
  slot: z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
      timeline: "timeline";
      document: "document";
      checklist: "checklist";
      log: "log";
    }>;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"turn_upsert">;
  epoch: z.ZodString;
  turn: z.ZodObject<{
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    status: z.ZodEnum<{
      error: "error";
      running: "running";
      completed: "completed";
      interrupted: "interrupted";
    }>;
    started_at: z.ZodString;
    ended_at: z.ZodOptional<z.ZodString>;
    error: z.ZodOptional<z.ZodObject<{
      code: z.ZodString;
      message: z.ZodString;
      retryable: z.ZodBoolean;
    }, z.core.$strip>>;
    checkpoint: z.ZodOptional<z.ZodObject<{
      files_restorable: z.ZodBoolean;
    }, z.core.$strip>>;
    items: z.ZodArray<z.ZodUnion<readonly [z.ZodObject<{
      type: z.ZodLiteral<"user">;
      client_msg_id: z.ZodOptional<z.ZodString>;
      command: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        args: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"message">;
      parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
        type: z.ZodLiteral<"text">;
        text: z.ZodString;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"file_ref">;
        path: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"attachment">;
        path: z.ZodString;
        media_type: z.ZodOptional<z.ZodString>;
        name: z.ZodOptional<z.ZodString>;
        size_bytes: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>, z.ZodObject<{
        type: z.ZodLiteral<"snippet">;
        text: z.ZodString;
        language: z.ZodOptional<z.ZodString>;
        source_path: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>], "type">>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"thinking">;
      text: z.ZodString;
      redacted: z.ZodOptional<z.ZodBoolean>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"tool">;
      title: z.ZodString;
      kind: z.ZodEnum<{
        delete: "delete";
        read: "read";
        edit: "edit";
        write: "write";
        execute: "execute";
        search: "search";
        fetch: "fetch";
        mcp: "mcp";
        other: "other";
      }>;
      status: z.ZodEnum<{
        pending: "pending";
        in_progress: "in_progress";
        completed: "completed";
        failed: "failed";
      }>;
      input: z.ZodOptional<z.ZodUnknown>;
      output: z.ZodOptional<z.ZodUnknown>;
      locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        start_line: z.ZodOptional<z.ZodNumber>;
        end_line: z.ZodOptional<z.ZodNumber>;
      }, z.core.$strip>>>;
      diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        path: z.ZodString;
        old_text: z.ZodOptional<z.ZodString>;
        new_text: z.ZodString;
      }, z.core.$strip>>>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"slot_ref">;
      slot_id: z.ZodString;
      role: z.ZodOptional<z.ZodString>;
      title: z.ZodString;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"notice">;
      kind: z.ZodString;
      title: z.ZodString;
      detail: z.ZodOptional<z.ZodString>;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodTemplateLiteral<`custom:${string}`>;
      title: z.ZodString;
      data: z.ZodUnknown;
      id: z.ZodString;
      stable_id: z.ZodOptional<z.ZodString>;
      seq: z.ZodNumber;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>]>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"item_upsert">;
  epoch: z.ZodString;
  turn_id: z.ZodString;
  item: z.ZodUnion<readonly [z.ZodObject<{
    type: z.ZodLiteral<"user">;
    client_msg_id: z.ZodOptional<z.ZodString>;
    command: z.ZodOptional<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      args: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      type: z.ZodLiteral<"text">;
      text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"file_ref">;
      path: z.ZodString;
      label: z.ZodOptional<z.ZodString>;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"attachment">;
      path: z.ZodString;
      media_type: z.ZodOptional<z.ZodString>;
      name: z.ZodOptional<z.ZodString>;
      size_bytes: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"snippet">;
      text: z.ZodString;
      language: z.ZodOptional<z.ZodString>;
      source_path: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "type">>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"message">;
    parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      type: z.ZodLiteral<"text">;
      text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"file_ref">;
      path: z.ZodString;
      label: z.ZodOptional<z.ZodString>;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"attachment">;
      path: z.ZodString;
      media_type: z.ZodOptional<z.ZodString>;
      name: z.ZodOptional<z.ZodString>;
      size_bytes: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"snippet">;
      text: z.ZodString;
      language: z.ZodOptional<z.ZodString>;
      source_path: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "type">>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"thinking">;
    text: z.ZodString;
    redacted: z.ZodOptional<z.ZodBoolean>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"tool">;
    title: z.ZodString;
    kind: z.ZodEnum<{
      delete: "delete";
      read: "read";
      edit: "edit";
      write: "write";
      execute: "execute";
      search: "search";
      fetch: "fetch";
      mcp: "mcp";
      other: "other";
    }>;
    status: z.ZodEnum<{
      pending: "pending";
      in_progress: "in_progress";
      completed: "completed";
      failed: "failed";
    }>;
    input: z.ZodOptional<z.ZodUnknown>;
    output: z.ZodOptional<z.ZodUnknown>;
    locations: z.ZodOptional<z.ZodArray<z.ZodObject<{
      path: z.ZodString;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>>;
    diffs: z.ZodOptional<z.ZodArray<z.ZodObject<{
      path: z.ZodString;
      old_text: z.ZodOptional<z.ZodString>;
      new_text: z.ZodString;
    }, z.core.$strip>>>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"slot_ref">;
    slot_id: z.ZodString;
    role: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodLiteral<"notice">;
    kind: z.ZodString;
    title: z.ZodString;
    detail: z.ZodOptional<z.ZodString>;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>, z.ZodObject<{
    type: z.ZodTemplateLiteral<`custom:${string}`>;
    title: z.ZodString;
    data: z.ZodUnknown;
    id: z.ZodString;
    stable_id: z.ZodOptional<z.ZodString>;
    seq: z.ZodNumber;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>]>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"slot_deleted">;
  slot_id: z.ZodString;
}, z.core.$strip>], "type">;
type SlotWatchEvent = z.infer<typeof SlotWatchEventSchema>;
declare const SlotsWatchEventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
  type: z.ZodLiteral<"slots_snapshot">;
  slots: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
      timeline: "timeline";
      document: "document";
      checklist: "checklist";
      log: "log";
    }>;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"slot_summary_upsert">;
  slot: z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
      timeline: "timeline";
      document: "document";
      checklist: "checklist";
      log: "log";
    }>;
    role: z.ZodString;
    title: z.ZodString;
    status: z.ZodEnum<{
      cancelled: "cancelled";
      ready: "ready";
      running: "running";
      waiting_interaction: "waiting_interaction";
      completed: "completed";
      failed: "failed";
    }>;
    summary: z.ZodOptional<z.ZodString>;
    parent_turn_id: z.ZodOptional<z.ZodString>;
    parent_item_id: z.ZodOptional<z.ZodString>;
    capabilities: z.ZodOptional<z.ZodObject<{
      interrupt: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      send: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      steer: z.ZodOptional<z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
    }, z.core.$strip>>;
    updated_at: z.ZodString;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
}, z.core.$strip>, z.ZodObject<{
  type: z.ZodLiteral<"slot_deleted">;
  slot_id: z.ZodString;
}, z.core.$strip>], "type">;
type SlotsWatchEvent = z.infer<typeof SlotsWatchEventSchema>;
declare const InspectContextRequestSchema: z.ZodObject<{
  agent: z.ZodOptional<z.ZodString>;
  cwd: z.ZodOptional<z.ZodString>;
  draft_selections: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodBoolean, z.ZodArray<z.ZodString>]>>>;
}, z.core.$strip>;
type InspectContextRequest = z.infer<typeof InspectContextRequestSchema>;
declare const InspectContextResponseSchema: z.ZodObject<{
  agent: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodOptional<z.ZodString>;
    version: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>;
  cwd: z.ZodOptional<z.ZodString>;
  capabilities: z.ZodObject<{
    send: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    steer: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    queue: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    interrupt: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    rename: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    delete: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    fork: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    rewind: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    set_selections: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    run_command: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    input_image: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    input_audio: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    input_file: z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
  }, z.core.$catchall<z.ZodObject<{
    supported: z.ZodBoolean;
    available: z.ZodBoolean;
    reason: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>>>;
  selections: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodEnum<{
      single: "single";
      multi: "multi";
      toggle: "toggle";
    }>;
    role: z.ZodString;
    label: z.ZodString;
    placement: z.ZodOptional<z.ZodEnum<{
      primary: "primary";
      overflow: "overflow";
    }>>;
    tone: z.ZodOptional<z.ZodEnum<{
      success: "success";
      default: "default";
      accent: "accent";
      warning: "warning";
      danger: "danger";
    }>>;
    disabled: z.ZodOptional<z.ZodBoolean>;
    disabled_reason: z.ZodOptional<z.ZodString>;
    value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
    values: z.ZodOptional<z.ZodArray<z.ZodString>>;
    options: z.ZodOptional<z.ZodArray<z.ZodObject<{
      value: z.ZodString;
      label: z.ZodString;
      short_label: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      group: z.ZodOptional<z.ZodString>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  commands: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    title: z.ZodOptional<z.ZodString>;
    description: z.ZodOptional<z.ZodString>;
    source: z.ZodOptional<z.ZodString>;
    execution: z.ZodEnum<{
      turn: "turn";
      action: "action";
    }>;
    args: z.ZodOptional<z.ZodObject<{
      mode: z.ZodEnum<{
        optional: "optional";
        required: "required";
        none: "none";
      }>;
      placeholder: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    disabled: z.ZodOptional<z.ZodBoolean>;
    disabled_reason: z.ZodOptional<z.ZodString>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
}, z.core.$strip>;
type InspectContextResponse = z.infer<typeof InspectContextResponseSchema>;
declare const CreateSessionRequestSchema: z.ZodObject<{
  client_request_id: z.ZodOptional<z.ZodString>;
  agent: z.ZodOptional<z.ZodString>;
  cwd: z.ZodOptional<z.ZodString>;
  title: z.ZodOptional<z.ZodString>;
  selections: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodBoolean, z.ZodArray<z.ZodString>]>>>;
  initial_send: z.ZodOptional<z.ZodObject<{
    client_msg_id: z.ZodString;
    parts: z.ZodArray<z.ZodDiscriminatedUnion<[z.ZodObject<{
      type: z.ZodLiteral<"text">;
      text: z.ZodString;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"file_ref">;
      path: z.ZodString;
      label: z.ZodOptional<z.ZodString>;
      start_line: z.ZodOptional<z.ZodNumber>;
      end_line: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"attachment">;
      path: z.ZodString;
      media_type: z.ZodOptional<z.ZodString>;
      name: z.ZodOptional<z.ZodString>;
      size_bytes: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>, z.ZodObject<{
      type: z.ZodLiteral<"snippet">;
      text: z.ZodString;
      language: z.ZodOptional<z.ZodString>;
      source_path: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>], "type">>;
    command: z.ZodOptional<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      args: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    delivery: z.ZodOptional<z.ZodEnum<{
      steer: "steer";
      queue: "queue";
      auto: "auto";
    }>>;
  }, z.core.$strip>>;
  ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, z.core.$strip>;
type CreateSessionRequest = z.infer<typeof CreateSessionRequestSchema>;
declare const CreateSessionResponseSchema: z.ZodObject<{
  session: z.ZodObject<{
    id: z.ZodString;
    agent: z.ZodObject<{
      id: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      version: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    native_session_id: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    cwd: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<{
      error: "error";
      idle: "idle";
      running: "running";
      waiting_interaction: "waiting_interaction";
    }>;
    turn_count: z.ZodOptional<z.ZodNumber>;
    pending_interaction_count: z.ZodOptional<z.ZodNumber>;
    created_at: z.ZodString;
    updated_at: z.ZodString;
    capabilities: z.ZodObject<{
      send: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      steer: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      queue: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      interrupt: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rename: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      delete: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      fork: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rewind: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      set_selections: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      run_command: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_image: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_audio: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_file: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    selections: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        single: "single";
        multi: "multi";
        toggle: "toggle";
      }>;
      role: z.ZodString;
      label: z.ZodString;
      placement: z.ZodOptional<z.ZodEnum<{
        primary: "primary";
        overflow: "overflow";
      }>>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
      values: z.ZodOptional<z.ZodArray<z.ZodString>>;
      options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        short_label: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
      }, z.core.$strip>>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    commands: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      source: z.ZodOptional<z.ZodString>;
      execution: z.ZodEnum<{
        turn: "turn";
        action: "action";
      }>;
      args: z.ZodOptional<z.ZodObject<{
        mode: z.ZodEnum<{
          optional: "optional";
          required: "required";
          none: "none";
        }>;
        placeholder: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    actions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
      kind: z.ZodEnum<{
        button: "button";
        text_input: "text_input";
      }>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    usage: z.ZodOptional<z.ZodObject<{
      context_used_tokens: z.ZodOptional<z.ZodNumber>;
      context_limit_tokens: z.ZodOptional<z.ZodNumber>;
      input_tokens: z.ZodOptional<z.ZodNumber>;
      output_tokens: z.ZodOptional<z.ZodNumber>;
      cost_usd: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    forked_from: z.ZodOptional<z.ZodObject<{
      session_id: z.ZodString;
      turn_id: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>;
  send_result: z.ZodOptional<z.ZodDiscriminatedUnion<[z.ZodObject<{
    outcome: z.ZodLiteral<"started">;
    turn_id: z.ZodString;
    item_id: z.ZodString;
  }, z.core.$strip>, z.ZodObject<{
    outcome: z.ZodLiteral<"steered">;
    turn_id: z.ZodString;
    item_id: z.ZodString;
  }, z.core.$strip>, z.ZodObject<{
    outcome: z.ZodLiteral<"queued">;
    queue_id: z.ZodString;
  }, z.core.$strip>], "outcome">>;
}, z.core.$strip>;
type CreateSessionResponse = z.infer<typeof CreateSessionResponseSchema>;
declare const RunSessionActionResponseSchema: z.ZodObject<{
  session: z.ZodOptional<z.ZodObject<{
    id: z.ZodString;
    agent: z.ZodObject<{
      id: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      version: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    native_session_id: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    cwd: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<{
      error: "error";
      idle: "idle";
      running: "running";
      waiting_interaction: "waiting_interaction";
    }>;
    turn_count: z.ZodOptional<z.ZodNumber>;
    pending_interaction_count: z.ZodOptional<z.ZodNumber>;
    created_at: z.ZodString;
    updated_at: z.ZodString;
    capabilities: z.ZodObject<{
      send: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      steer: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      queue: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      interrupt: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rename: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      delete: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      fork: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rewind: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      set_selections: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      run_command: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_image: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_audio: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_file: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    selections: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        single: "single";
        multi: "multi";
        toggle: "toggle";
      }>;
      role: z.ZodString;
      label: z.ZodString;
      placement: z.ZodOptional<z.ZodEnum<{
        primary: "primary";
        overflow: "overflow";
      }>>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
      values: z.ZodOptional<z.ZodArray<z.ZodString>>;
      options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        short_label: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
      }, z.core.$strip>>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    commands: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      source: z.ZodOptional<z.ZodString>;
      execution: z.ZodEnum<{
        turn: "turn";
        action: "action";
      }>;
      args: z.ZodOptional<z.ZodObject<{
        mode: z.ZodEnum<{
          optional: "optional";
          required: "required";
          none: "none";
        }>;
        placeholder: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    actions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
      kind: z.ZodEnum<{
        button: "button";
        text_input: "text_input";
      }>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    usage: z.ZodOptional<z.ZodObject<{
      context_used_tokens: z.ZodOptional<z.ZodNumber>;
      context_limit_tokens: z.ZodOptional<z.ZodNumber>;
      input_tokens: z.ZodOptional<z.ZodNumber>;
      output_tokens: z.ZodOptional<z.ZodNumber>;
      cost_usd: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    forked_from: z.ZodOptional<z.ZodObject<{
      session_id: z.ZodString;
      turn_id: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  created_session: z.ZodOptional<z.ZodObject<{
    id: z.ZodString;
    agent: z.ZodObject<{
      id: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      version: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>;
    native_session_id: z.ZodOptional<z.ZodString>;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    cwd: z.ZodOptional<z.ZodString>;
    branch: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<{
      error: "error";
      idle: "idle";
      running: "running";
      waiting_interaction: "waiting_interaction";
    }>;
    turn_count: z.ZodOptional<z.ZodNumber>;
    pending_interaction_count: z.ZodOptional<z.ZodNumber>;
    created_at: z.ZodString;
    updated_at: z.ZodString;
    capabilities: z.ZodObject<{
      send: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      steer: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      queue: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      interrupt: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rename: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      delete: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      fork: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      rewind: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      set_selections: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      run_command: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_image: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_audio: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
      input_file: z.ZodObject<{
        supported: z.ZodBoolean;
        available: z.ZodBoolean;
        reason: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>;
    }, z.core.$catchall<z.ZodObject<{
      supported: z.ZodBoolean;
      available: z.ZodBoolean;
      reason: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    selections: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      kind: z.ZodEnum<{
        single: "single";
        multi: "multi";
        toggle: "toggle";
      }>;
      role: z.ZodString;
      label: z.ZodString;
      placement: z.ZodOptional<z.ZodEnum<{
        primary: "primary";
        overflow: "overflow";
      }>>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      value: z.ZodOptional<z.ZodUnion<readonly [z.ZodString, z.ZodBoolean]>>;
      values: z.ZodOptional<z.ZodArray<z.ZodString>>;
      options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
        short_label: z.ZodOptional<z.ZodString>;
        description: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        tone: z.ZodOptional<z.ZodEnum<{
          success: "success";
          default: "default";
          accent: "accent";
          warning: "warning";
          danger: "danger";
        }>>;
        badges: z.ZodOptional<z.ZodArray<z.ZodString>>;
      }, z.core.$strip>>>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    commands: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      name: z.ZodString;
      title: z.ZodOptional<z.ZodString>;
      description: z.ZodOptional<z.ZodString>;
      source: z.ZodOptional<z.ZodString>;
      execution: z.ZodEnum<{
        turn: "turn";
        action: "action";
      }>;
      args: z.ZodOptional<z.ZodObject<{
        mode: z.ZodEnum<{
          optional: "optional";
          required: "required";
          none: "none";
        }>;
        placeholder: z.ZodOptional<z.ZodString>;
      }, z.core.$strip>>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    actions: z.ZodArray<z.ZodObject<{
      id: z.ZodString;
      label: z.ZodString;
      description: z.ZodOptional<z.ZodString>;
      kind: z.ZodEnum<{
        button: "button";
        text_input: "text_input";
      }>;
      tone: z.ZodOptional<z.ZodEnum<{
        success: "success";
        default: "default";
        accent: "accent";
        warning: "warning";
        danger: "danger";
      }>>;
      confirm: z.ZodOptional<z.ZodString>;
      placeholder: z.ZodOptional<z.ZodString>;
      initial_value: z.ZodOptional<z.ZodString>;
      disabled: z.ZodOptional<z.ZodBoolean>;
      disabled_reason: z.ZodOptional<z.ZodString>;
      ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, z.core.$strip>>;
    usage: z.ZodOptional<z.ZodObject<{
      context_used_tokens: z.ZodOptional<z.ZodNumber>;
      context_limit_tokens: z.ZodOptional<z.ZodNumber>;
      input_tokens: z.ZodOptional<z.ZodNumber>;
      output_tokens: z.ZodOptional<z.ZodNumber>;
      cost_usd: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    forked_from: z.ZodOptional<z.ZodObject<{
      session_id: z.ZodString;
      turn_id: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>;
    ext: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
  }, z.core.$strip>>;
  deleted: z.ZodOptional<z.ZodBoolean>;
  notice: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
type RunSessionActionResponse = z.infer<typeof RunSessionActionResponseSchema>;
type RpcErrorCode = "invalid_argument" | "not_found" | "unauthenticated" | "unsupported_capability" | "epoch_mismatch" | "interaction_closed" | "busy" | "payload_too_large" | "cancelled" | "internal";
interface RpcErrorShape {
  code: RpcErrorCode;
  message: string;
  retryable: boolean;
  details?: Record<string, unknown>;
}
declare class AapError extends Error {
  readonly code: RpcErrorCode;
  readonly retryable: boolean;
  readonly details?: Record<string, unknown>;
  constructor(code: RpcErrorCode, message: string, options?: {
    retryable?: boolean;
    details?: Record<string, unknown>;
    cause?: unknown;
  });
  toJSON(): RpcErrorShape;
  static fromShape(shape: RpcErrorShape): AapError;
  static fromUnknown(err: unknown): AapError;
}
interface CallOptions {
  signal?: AbortSignal;
}
interface AapTransportClient {
  unary<TRes>(method: string, params: Record<string, unknown>, options?: CallOptions): Promise<TRes>;
  stream<TEv>(method: string, params: Record<string, unknown>, options?: CallOptions): AsyncIterable<TEv>;
  close(): Promise<void>;
}
declare class AapClient {
  private readonly transport;
  constructor(transport: AapTransportClient);
  getAgents(options?: CallOptions): Promise<{
    agents: AgentDescriptor[];
  }>;
  watchAgents(options?: CallOptions): AsyncIterable<AgentsWatchEvent>;
  authenticate(params: {
    agent?: string;
    method_id: string;
    input?: Record<string, string>;
  }, options?: CallOptions): Promise<AuthenticateResult>;
  inspectContext(params?: InspectContextRequest, options?: CallOptions): Promise<InspectContextResponse>;
  getSessions(params?: {
    agent?: string;
    cwd?: string;
    cursor?: string;
    limit?: number;
    summary_only?: boolean;
  }, options?: CallOptions): Promise<{
    sessions: Session[];
    next_cursor?: string;
  }>;
  watchSessions(params?: {
    agent?: string;
    cwd?: string;
    summary_only?: boolean;
  }, options?: CallOptions): AsyncIterable<SessionsWatchEvent>;
  getSession(sessionId: ID, options?: CallOptions): Promise<{
    session: Session;
  }>;
  createSession(params?: CreateSessionRequest, options?: CallOptions): Promise<CreateSessionResponse>;
  renameSession(sessionId: ID, title: string, options?: CallOptions): Promise<{
    session: Session;
  }>;
  deleteSession(sessionId: ID, options?: CallOptions): Promise<{
    ok: true;
  }>;
  forkSession(params: {
    session_id: ID;
    upto_turn_id?: ID;
    title?: string;
  }, options?: CallOptions): Promise<{
    session: Session;
  }>;
  rewindSession(params: {
    session_id: ID;
    after_turn_id: ID | null;
    mode?: "conversation" | "files" | "both";
  }, options?: CallOptions): Promise<{
    epoch: string;
  }>;
  runSessionAction(params: {
    session_id: ID;
    action_id: string;
    input?: string;
  }, options?: CallOptions): Promise<RunSessionActionResponse>;
  getSnapshot(params: {
    session_id: ID;
    max_turns?: number;
    include_commands?: boolean;
    slot_kinds?: SlotKind[];
  }, options?: CallOptions): Promise<Snapshot>;
  getTimeline(params: {
    session_id: ID;
    slot_id?: ID;
    epoch?: string;
    before_turn_seq?: number;
    max_turns: number;
  }, options?: CallOptions): Promise<TimelineSlice>;
  watchSession(params: {
    session_id: ID;
    max_turns?: number;
    include_commands?: boolean;
    slot_kinds?: SlotKind[];
  }, options?: CallOptions): AsyncIterable<WatchEvent>;
  send(params: {
    session_id: ID;
    slot_id?: ID;
    client_msg_id: string;
    parts: ContentPart[];
    command?: CommandInvocation;
    delivery?: "auto" | "steer" | "queue";
  }, options?: CallOptions): Promise<SendResult>;
  cancelQueued(sessionId: ID, queueId: ID, options?: CallOptions): Promise<{
    ok: true;
  }>;
  promoteQueued(params: {
    session_id: ID;
    queue_id: ID;
    mode: "steer" | "interrupt_and_send";
  }, options?: CallOptions): Promise<SendResult>;
  interrupt(sessionId: ID, slotId?: ID, options?: CallOptions): Promise<{
    ok: true;
  }>;
  setSelections(sessionId: ID, values: Record<string, SelectionValue>, options?: CallOptions): Promise<{
    selections: Selection[];
  }>;
  runCommand(params: {
    session_id: ID;
    command_id: string;
    args?: string;
  }, options?: CallOptions): Promise<{
    notice?: string;
  }>;
  interact(params: {
    session_id: ID;
    interaction_id: ID;
    action_id: string;
    input?: unknown;
  }, options?: CallOptions): Promise<{
    resolved: boolean;
  }>;
  getCommands(sessionId: ID, options?: CallOptions): Promise<{
    commands: Command[];
  }>;
  getSlots(params: {
    session_id: ID;
    kinds?: SlotKind[];
  }, options?: CallOptions): Promise<{
    slots: SlotSummary[];
  }>;
  watchSlots(params: {
    session_id: ID;
    kinds?: SlotKind[];
  }, options?: CallOptions): AsyncIterable<SlotsWatchEvent>;
  getSlot(params: {
    session_id: ID;
    slot_id: ID;
    max_turns?: number;
  }, options?: CallOptions): Promise<SlotSnapshot>;
  watchSlot(params: {
    session_id: ID;
    slot_id: ID;
    max_turns?: number;
  }, options?: CallOptions): AsyncIterable<SlotWatchEvent>;
  close(): Promise<void>;
}
/**
 * The local RPC contract, version 1: the identifiers a client and the plugin
 * share, and what `info` answers. Node built-ins only.
 *
 * Within a contract version only additions are allowed: new optional fields in
 * endpoint records and in `info`, and new methods. Anything else (renaming or
 * removing a field, a method, or changing the endpoint record schema) takes
 * the next version, which renames the service and writes records of that
 * version; clients of another version skip such records. The package version
 * follows semver for this contract.
 */
/** The contract version, carried by the service name, endpoint records and `info`. */
declare const CONTRACT_VERSION = 1;
/** Protocol name reported by `info`. */
declare const PROTOCOL = "agents-anywhere-dsh-agent-bridge";
/** Targeted MeshCall service the plugin serves on its local Router; one duplex call per ACP connection. */
declare const RPC_SERVICE = "aa.dsh.bridge.v1.Acp";
/** AAP metadata advertised in `info` responses (never includes secrets/tokens). */
interface AapEndpointInfo {
  protocolVersion: string;
  services: readonly string[];
  instanceId: string;
  routerUrl: string;
  httpUrl: string;
  requestedPort?: number;
  portFallbackReason?: string;
}
/** What `info` reports. Later releases of this contract version may add fields. */
type BridgeInfo = {
  protocol: typeof PROTOCOL;
  version: typeof CONTRACT_VERSION;
  /** ACP protocol version the bridge speaks; `initialize` still negotiates it per connection. */
  acpProtocolVersion: number;
  bridgeVersion: string;
  /** The DSH release the plugin runs in, when it could read it. */
  runtimeVersion?: string;
  /** The DSH process. */
  pid: number;
  /** ACP connections open now. */
  connections: number;
  /** DSH sessions those connections follow. */
  followed: number;
  /** Whether DSH delivers approvals and questions to the bridge yet. */
  interactions: {
    approvals: boolean;
    questions: boolean;
  };
  /** Native AAP v0.1 services co-hosted on the same local MeshCall Router. */
  aap?: AapEndpointInfo;
};
interface LauncherTarget {
  /** Executable that runs JavaScript: Node.js, or Electron in Node mode. */
  runtime: string;
  /** Whether `runtime` is Electron and needs `ELECTRON_RUN_AS_NODE`. */
  electron: boolean;
  /** Absolute path of the stdio bridge script. */
  script: string;
  home?: string;
  dshHome?: string;
}
interface EndpointRecord {
  v: typeof CONTRACT_VERSION;
  protocol: 'meshcall';
  instance_id: string;
  pid: number;
  /** ISO time the plugin instance started serving; clients prefer the newest. */
  started_at: string;
  router_url: string;
  http_url: string;
  /** Scoped MeshCall client API key (`mk_client_...`); the record file is readable by its owner only (0600). */
  token: string;
  services: readonly string[];
  aap_protocol_version: string;
  bridge_version: string;
  runtime_version?: string;
  profile_directory?: string;
  /** What this instance's launcher runs, so that it can take the launcher over when another instance unloads. */
  application?: Application;
  launcher?: LauncherTarget;
}
declare const APPLICATION_KINDS: readonly ["next", "beta", "official", "cli", "other"];
type ApplicationKind = (typeof APPLICATION_KINDS)[number];
interface Application {
  id: string;
  kind: ApplicationKind;
  bundleId: string;
  name: string;
  version: string;
  bridgeVersion: string;
  dshHome: string;
  profileDirectory: string;
  profile: string;
  background: boolean;
  registeredAt: string;
  launcher: LauncherTarget;
  cliEntry?: string;
}
interface ConnectorAgentSummary {
  agentId: string;
  name: string;
  kind: 'builtin' | 'custom';
  protocol: 'acp' | 'aap';
  enabled: boolean;
  status: 'disabled' | 'starting' | 'running' | 'error';
  sleeping: boolean;
  installed: boolean;
  program: string | null;
  version: string | null;
  lastError: string | null;
  sessionCount: number;
}
type ConnectorConnectionErrorCode = 'not-running' | 'unreachable' | 'agent-not-found' | 'agent-not-installed' | 'agent-disabled' | 'agent-error';
declare class ConnectorConnectionError extends Error {
  readonly code: ConnectorConnectionErrorCode;
  constructor(code: ConnectorConnectionErrorCode, message: string, options?: ErrorOptions);
}
interface ConnectorConnectOptions {
  /** Override Connector data directory (defaults to `~/.agents-anywhere/connector-v3`). */
  dataDir?: string;
  /** Per-RPC timeout in milliseconds (defaults to 5000). */
  timeoutMs?: number;
  /** Optional MeshCall peer ID for diagnostics. */
  peerId?: string;
  /** Optional MeshCall logger. */
  logger?: RpcLogger;
}
interface ConnectorLocalConnection {
  readonly dataDir: string;
  readonly routerUrl: string;
  readonly instanceId: string;
  readonly connectorVersion?: string | undefined;
  openAapClient(): AapClient;
  listAgents(refresh?: boolean): Promise<ConnectorAgentSummary[]>;
  enableAgent(agentId: string): Promise<ConnectorAgentSummary>;
  disableAgent(agentId: string): Promise<ConnectorAgentSummary>;
  close(): Promise<void>;
}
interface EnsureAgentReadyOptions {
  /** Enable a disabled agent automatically before waiting for it to start (default `true`). */
  autoEnable?: boolean;
  /** Maximum wait time for the agent to become `running`, in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Polling interval while waiting for `starting` -> `running`, in milliseconds (default 250). */
  pollMs?: number;
  signal?: AbortSignal;
}
/**
 * Connect to a running local Agents Anywhere Connector via its `local-admin.json` discovery file.
 * Resolves the live business `instanceId` and exchanges the admin token for a scoped business token.
 */
declare function connectConnector(options?: ConnectorConnectOptions): Promise<ConnectorLocalConnection>;
/**
 * Ensure the requested agent exists, is installed, is enabled (unless `autoEnable: false`),
 * and reaches `running` state before opening sessions against it.
 */
declare function ensureAgentReady(conn: ConnectorLocalConnection, agentId: string, options?: EnsureAgentReadyOptions): Promise<ConnectorAgentSummary>;
/**
 * `~/.agents-anywhere/dsh-agent-bridge` under the operating-system user's home. It does
 * not follow DSH_HOME, so the launcher and AA Connector find every DSH process of this user.
 */
declare function defaultHome(): string;
/** One ACP JSON-RPC message as the RPC carries it: a JSON object, never rewritten. */
type AcpMessage = Record<string, unknown>;
/** One ACP connection as the raw duplex call. Read DSH's messages while sending, or DSH stops sending. */
interface AcpCall extends AsyncIterable<AcpMessage> {
  /** Send one message to DSH; rejects once the connection has ended. */
  send(message: AcpMessage): Promise<void>;
  /** Send nothing more; DSH then ends this ACP connection. */
  closeSend(): Promise<void>;
  /** End this ACP connection at once. */
  cancel(): Promise<void>;
}
/** `no-instance`: no running DSH (matching `instance`) loaded the plugin. `unreachable`: every candidate failed. */
type DshBridgeErrorCode = 'no-instance' | 'unreachable';
/** Why one DSH instance was not used: its `info` identity did not match the record, or the RPC failed. */
interface InstanceFailure {
  instanceId: string;
  reason: 'mismatched' | 'error';
  error?: unknown;
}
declare class DshBridgeError extends Error {
  readonly code: DshBridgeErrorCode;
  /** Instances tried, in order, for `unreachable`. */
  readonly failures: readonly InstanceFailure[];
  constructor(code: DshBridgeErrorCode, message: string, failures?: readonly InstanceFailure[], options?: ErrorOptions);
}
interface FindOptions {
  /** Where the endpoint records are; `~/.agents-anywhere/dsh-agent-bridge` of the operating-system user by default. */
  home?: string;
}
/** Endpoint records of running DSH processes that loaded the plugin, newest first. Records of other contract versions are skipped. */
declare function listInstances(options?: FindOptions): Promise<EndpointRecord[]>;
interface ConnectOptions extends FindOptions {
  /** An instance ID or a prefix of it. Without it, the newest instance that answers and matches is used. */
  instance?: string;
  /** Restrict a background launch to the selected Profile directory. */
  application?: Application;
  strictApplication?: boolean;
  profileDirectory?: string;
  /** How long `info` may take per instance, in milliseconds; 5000 by default. */
  timeoutMs?: number;
  /** MeshCall peer ID, for diagnostics. */
  peerId?: string;
  /** MeshCall's background diagnostics. */
  logger?: RpcLogger;
}
interface DshConnection {
  /** The endpoint record of the DSH this connection reached. */
  readonly record: EndpointRecord;
  /** What the plugin reported when the connection was made. */
  readonly info: BridgeInfo;
  /** What the plugin reports now. */
  fetchInfo(): Promise<BridgeInfo>;
  /** Open one ACP connection as a stream for the ACP SDK: `client(...).connect(connection.openAcpStream())`. */
  openAcpStream(): Stream;
  /** Open one ACP connection as the raw duplex call. */
  openAcpCall(): AcpCall;
  /**
   * Open an AAP v0.1 client over this connection's MeshCall Router transport.
   * Closing the returned AapClient does not close the shared DshConnection; call `DshConnection.close()` when done.
   */
  openAapClient(): AapClient;
  /** Close the Mesh connection; every ACP connection opened through it ends. */
  close(): Promise<void>;
}
/**
 * A raw ACP call as an ACP SDK stream. A send after the connection ended rejects, which ends the
 * SDK connection and fails its pending requests instead of leaving them waiting.
 */
declare function acpStream(call: AcpCall): Stream;
/**
 * Connect to a running DSH via its local MeshCall Router: the newest instance first,
 * then older ones when it does not answer or its identity does not match its record.
 */
declare function connectDsh(options?: ConnectOptions): Promise<DshConnection>;
export { type AapClient, type AapEndpointInfo, AapError, AcpCall, AcpMessage, type BridgeInfo, CONTRACT_VERSION, ConnectOptions, type ConnectorAgentSummary, type ConnectorConnectOptions, ConnectorConnectionError, type ConnectorConnectionErrorCode, type ConnectorLocalConnection, DshBridgeError, DshBridgeErrorCode, DshConnection, type EndpointRecord, type EnsureAgentReadyOptions, FindOptions, InstanceFailure, PROTOCOL, RPC_SERVICE, acpStream, connectConnector, connectDsh, defaultHome, ensureAgentReady, listInstances };
//# sourceMappingURL=client.d.ts.map