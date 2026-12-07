/**
 * parsing-helpers.test module.
 *
 * @remarks
 * Comprehensive tests for asm-parsing-helpers, register-parsing-helpers, stack-parsing-helpers, and thread-parsing-helpers.
 */

/**
 * @file parsing-helpers.test.ts
 * @description Comprehensive tests for MI result strategy parsing helpers.
 */

import { describe, expect, it, vi } from "vitest";
import { parseAsmRows } from "../../../../../src/main/mi-interface/mi-result-strategies/asm-parsing-helpers";
import { parseRegisterPayload } from "../../../../../src/main/mi-interface/mi-result-strategies/register-parsing-helpers";
import { parseStackFrameFromGroups, type ParsedStackFrameData } from "../../../../../src/main/mi-interface/mi-result-strategies/stack-parsing-helpers";
import { parseThreadFrameFromGroups, type ParsedThreadFrameData } from "../../../../../src/main/mi-interface/mi-result-strategies/thread-parsing-helpers";

// ========== ASM Parsing Helpers Tests ==========
describe("asm-parsing-helpers", () => {
  const mockParseInstructions = vi.fn((inst: string) => [
    { text: inst, type: "instruction" },
  ]);

  const rgxAsmData = /asm_insns=\[(?<asm_list>.*)]$/;
  const rgxAsmRow = /(?<asm_row>address="(?<address>[^"]*)",func-name="(?<func>[^"]*)",offset="(?<offset>[^"]*)",opcodes="(?<opcodes>[^"]*)",inst="(?<inst>[^"]*)")/g;

  describe("parseAsmRows", () => {
    it("should parse single asm row correctly", () => {
      const output =
        'asm_insns=[address="0x08000100",func-name="main",offset="0",opcodes="00",inst="nop"]';
      mockParseInstructions.mockReturnValue([{ text: "nop", type: "instruction" }]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        address: "0x08000100",
        func: "0x08000100-main",
        offset: "0",
        opcodes: "00",
        instructions: [{ text: "nop", type: "instruction" }],
      });
    });

    it("should parse multiple asm rows with same function", () => {
      const output =
        'asm_insns=[address="0x08000100",func-name="main",offset="0",opcodes="00",inst="nop",address="0x08000104",func-name="main",offset="4",opcodes="01",inst="add"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result).toHaveLength(2);
      expect(result[0]?.func).toBe("0x08000100-main");
      expect(result[1]?.func).toBe("0x08000100-main");
      expect(result[0]?.address).toBe("0x08000100");
      expect(result[1]?.address).toBe("0x08000104");
    });

    it("should handle function transitions correctly", () => {
      const output =
        'asm_insns=[address="0x08000100",func-name="main",offset="0",opcodes="00",inst="nop",address="0x08000200",func-name="helper",offset="0",opcodes="01",inst="add"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result).toHaveLength(2);
      expect(result[0]?.func).toBe("0x08000100-main");
      expect(result[1]?.func).toBe("0x08000200-helper");
    });

    it("should handle back to main after helper", () => {
      const output =
        'asm_insns=[address="0x08000100",func-name="main",offset="0",opcodes="00",inst="nop",address="0x08000200",func-name="helper",offset="0",opcodes="01",inst="add",address="0x08000108",func-name="main",offset="8",opcodes="02",inst="sub"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result).toHaveLength(3);
      expect(result[0]?.func).toBe("0x08000100-main");
      expect(result[1]?.func).toBe("0x08000200-helper");
      expect(result[2]?.func).toBe("0x08000108-main");
    });

    it("should handle empty asm list", () => {
      const output = "asm_insns=[]";
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result).toHaveLength(0);
    });

    it("should handle rows with empty groups", () => {
      const output =
        'asm_insns=[address="",func-name="",offset="",opcodes="",inst=""]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result).toHaveLength(1);
      expect(result[0]?.address).toBe("");
      expect(result[0]?.func).toBe("");
      expect(result[0]?.offset).toBe("");
      expect(result[0]?.opcodes).toBe("");
    });

    it("should use parseInstructions callback for all rows", () => {
      const output =
        'asm_insns=[address="0x1",func-name="f1",offset="0",opcodes="00",inst="nop",address="0x2",func-name="f1",offset="4",opcodes="01",inst="add"]';
      mockParseInstructions.mockClear();
      mockParseInstructions.mockReturnValue([{ text: "parsed", type: "instruction" }]);

      parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(mockParseInstructions).toHaveBeenCalledTimes(2);
      expect(mockParseInstructions).toHaveBeenNthCalledWith(1, "nop");
      expect(mockParseInstructions).toHaveBeenNthCalledWith(2, "add");
    });

    it("should maintain currentFunc state across rows", () => {
      const output =
        'asm_insns=[address="0x100",func-name="main",offset="0",opcodes="00",inst="nop",address="0x104",func-name="main",offset="4",opcodes="01",inst="add",address="0x108",func-name="main",offset="8",opcodes="02",inst="sub"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      const allMainFunc = result.every((row) => row.func === "0x100-main");
      expect(allMainFunc).toBe(true);
    });

    it("should handle complex opcode sequences", () => {
      const output =
        'asm_insns=[address="0x1000",func-name="complex",offset="0",opcodes="4883ec48",inst="sub    $0x48,%rsp"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result[0]?.opcodes).toBe("4883ec48");
      expect(result[0]?.address).toBe("0x1000");
    });

    it("should map addresses correctly when function changes", () => {
      const output =
        'asm_insns=[address="0x100",func-name="f1",offset="0",opcodes="00",inst="nop",address="0x200",func-name="f2",offset="0",opcodes="01",inst="add",address="0x300",func-name="f3",offset="0",opcodes="02",inst="sub"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result[0]?.func).toBe("0x100-f1");
      expect(result[1]?.func).toBe("0x200-f2");
      expect(result[2]?.func).toBe("0x300-f3");
    });

    it("should handle rows with no address when function changes", () => {
      const output =
        'asm_insns=[address="",func-name="f1",offset="0",opcodes="00",inst="nop",address="0x200",func-name="f2",offset="0",opcodes="01",inst="add"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result[0]?.func).toBe("f1");
      expect(result[1]?.func).toBe("0x200-f2");
    });

    it("should handle multiple function transitions in sequence", () => {
      const output =
        'asm_insns=[address="0x1",func-name="a",offset="0",opcodes="00",inst="nop",address="0x2",func-name="b",offset="0",opcodes="01",inst="add",address="0x3",func-name="c",offset="0",opcodes="02",inst="sub",address="0x4",func-name="d",offset="0",opcodes="03",inst="mov",address="0x5",func-name="a",offset="1",opcodes="04",inst="xor"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result).toHaveLength(5);
      expect(result[0]?.func).toBe("0x1-a");
      expect(result[1]?.func).toBe("0x2-b");
      expect(result[2]?.func).toBe("0x3-c");
      expect(result[3]?.func).toBe("0x4-d");
      expect(result[4]?.func).toBe("0x5-a");
    });

    it("should handle same function name appearing multiple times", () => {
      const output =
        'asm_insns=[address="0x100",func-name="main",offset="0",opcodes="00",inst="push",address="0x104",func-name="main",offset="4",opcodes="01",inst="mov",address="0x108",func-name="helper",offset="0",opcodes="02",inst="call",address="0x10c",func-name="main",offset="8",opcodes="03",inst="pop"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result[0]?.func).toBe("0x100-main");
      expect(result[1]?.func).toBe("0x100-main");
      expect(result[2]?.func).toBe("0x108-helper");
      expect(result[3]?.func).toBe("0x10c-main");
    });

    it("should handle empty offset and opcodes", () => {
      const output =
        'asm_insns=[address="0x1",func-name="f",offset="",opcodes="",inst="nop"]';
      mockParseInstructions.mockReturnValue([]);

      const result = parseAsmRows(output, rgxAsmData, rgxAsmRow, mockParseInstructions);

      expect(result[0]?.offset).toBe("");
      expect(result[0]?.opcodes).toBe("");
    });
  });
});

// ========== Register Parsing Helpers Tests ==========
describe("register-parsing-helpers", () => {
  const rgxCleanList = /\[(?<list>.*)\]/;
  const rgxRegisterValues = /{number="(?<number>[^"]*)",value="(?<value>[^"]*)"}/g;

  describe("parseRegisterPayload", () => {
    it("should parse register names correctly", () => {
      const resList = '["r0","r1","r2"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toEqual(["r0", "r1", "r2"]);
      expect(result.values).toHaveLength(0);
    });

    it("should parse register values correctly", () => {
      const resList = '[{number="0",value="0x0"},{number="1",value="0x1"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toHaveLength(0);
      expect(result.values).toEqual([
        { number: "0", value: "0x0" },
        { number: "1", value: "0x1" },
      ]);
    });

    it("should handle single register name", () => {
      const resList = '["r0"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toEqual(["r0"]);
      expect(result.values).toHaveLength(0);
    });

    it("should handle single register value", () => {
      const resList = '[{number="0",value="0x0"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toHaveLength(0);
      expect(result.values).toEqual([{ number: "0", value: "0x0" }]);
    });

    it("should handle empty register names list", () => {
      const resList = '[""]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toEqual([""]);
      expect(result.values).toHaveLength(0);
    });

    it("should handle empty register values list", () => {
      const resList = "[]";

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toHaveLength(0);
      expect(result.values).toHaveLength(0);
    });

    it("should filter out invalid register values", () => {
      const resList = '[{number="0",value="0x0"},{number="",value="0x1"},{number="1",value=""}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values).toEqual([{ number: "0", value: "0x0" }]);
    });

    it("should handle register names with complex patterns", () => {
      const resList = '["r0","r1","sp","lr","pc"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toEqual(["r0", "r1", "sp", "lr", "pc"]);
    });

    it("should remove quotes from register names", () => {
      const resList = '["register1","register2"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).not.toContain('"');
      expect(result.names[0]).toBe("register1");
    });

    it("should handle multiple register values with hex values", () => {
      const resList =
        '[{number="0",value="0xDEADBEEF"},{number="1",value="0x12345678"},{number="2",value="0xABCDEF00"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values).toHaveLength(3);
      expect(result.values[0]?.value).toBe("0xDEADBEEF");
      expect(result.values[2]?.value).toBe("0xABCDEF00");
    });

    it("should handle register values with large decimal numbers", () => {
      const resList = '[{number="0",value="12345"},{number="1",value="99999"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values[0]?.value).toBe("12345");
      expect(result.values[1]?.value).toBe("99999");
    });

    it("should distinguish between register names and values by detecting quotes at start", () => {
      const namesResList = '["r0","r1","r2"]';
      const valuesResList = '[{number="0",value="0x0"},{number="1",value="0x1"}]';

      const namesResult = parseRegisterPayload(namesResList, rgxCleanList, rgxRegisterValues);
      const valuesResult = parseRegisterPayload(valuesResList, rgxCleanList, rgxRegisterValues);

      expect(namesResult.names.length).toBeGreaterThan(0);
      expect(namesResult.values.length).toBe(0);
      expect(valuesResult.names.length).toBe(0);
      expect(valuesResult.values.length).toBeGreaterThan(0);
    });

    it("should return empty names and values for empty list", () => {
      const resList = "[]";

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names.length).toBe(0);
      expect(result.values.length).toBe(0);
    });

    it("should handle register names starting with quote", () => {
      const resList = '["r0","r1"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names.length).toBe(2);
      expect(result.values.length).toBe(0);
    });

    it("should handle register values not starting with quote", () => {
      const resList = '[{number="0",value="0x0"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names.length).toBe(0);
      expect(result.values.length).toBe(1);
    });

    it("should properly detect format by checking for leading double-quote", () => {
      const resList1 = '["r0"]';
      const result1 = parseRegisterPayload(resList1, rgxCleanList, rgxRegisterValues);
      expect(result1.names.length).toBe(1);

      const resList2 = '[{"number"="0"}]';
      const result2 = parseRegisterPayload(resList2, rgxCleanList, rgxRegisterValues);
      expect(result2.names.length).toBe(0);
    });

    it("should clean quotes from multiple register names", () => {
      const resList = '["reg1","reg2","reg3","reg4","reg5"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toEqual(["reg1", "reg2", "reg3", "reg4", "reg5"]);
      expect(result.names.every((name) => !name.includes('"'))).toBe(true);
    });

    it("should handle register names with numbers and underscores", () => {
      const resList = '["r0","r1_hi","r2_lo","sp","fp"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toContain("r0");
      expect(result.names).toContain("r1_hi");
      expect(result.names).toContain("r2_lo");
      expect(result.names).toContain("sp");
      expect(result.names).toContain("fp");
    });

    it("should handle register values with different value formats", () => {
      const resList =
        '[{number="0",value="0x0"},{number="1",value="0xFFFFFFFF"},{number="2",value="0"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values).toHaveLength(3);
      expect(result.values[0]?.value).toBe("0x0");
      expect(result.values[1]?.value).toBe("0xFFFFFFFF");
      expect(result.values[2]?.value).toBe("0");
    });

    it("should maintain value order from input", () => {
      const resList =
        '[{number="5",value="0x50"},{number="3",value="0x30"},{number="10",value="0x100"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values[0]?.number).toBe("5");
      expect(result.values[1]?.number).toBe("3");
      expect(result.values[2]?.number).toBe("10");
    });

    it("should handle names with only quotes at boundaries", () => {
      const resList = '["name"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toEqual(["name"]);
      expect(result.names[0]).not.toContain('"');
    });

    it("should handle case where getRegexGroups returns null", () => {
      const resList = '["r0","r1"]';
      const rgxCleanListBad = /(?<nomatch>.*)/;

      const result = parseRegisterPayload(resList, rgxCleanListBad, rgxRegisterValues);

      expect(result.names).toEqual([""]);
    });

    it("should handle register with number but missing value", () => {
      const resList = '[{number="5",value=""}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values).toHaveLength(0);
    });

    it("should handle register with value but missing number", () => {
      const resList = '[{number="",value="0xABC"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values).toHaveLength(0);
    });

    it("should handle register with both number and value empty", () => {
      const resList = '[{number="",value=""}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.values).toHaveLength(0);
    });

    it("should split comma-separated register names correctly", () => {
      const resList = '["reg_a","reg_b","reg_c"]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toHaveLength(3);
      expect(result.names[0]).toBe("reg_a");
      expect(result.names[1]).toBe("reg_b");
      expect(result.names[2]).toBe("reg_c");
    });

    it("should handle names format without starting with [\"", () => {
      const resList = '[{number="1",value="0x10"}]';

      const result = parseRegisterPayload(resList, rgxCleanList, rgxRegisterValues);

      expect(result.names).toHaveLength(0);
      expect(result.values.length).toBeGreaterThan(0);
    });
  });
});

// ========== Stack Parsing Helpers Tests ==========
describe("stack-parsing-helpers", () => {
  describe("parseStackFrameFromGroups", () => {
    it("should parse complete frame groups", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        addr: "0x1",
        func: "main",
        args: "argc=1, argv=0x...",
        file: "main.c",
        fullname: "/path/to/main.c",
        line: "10",
        from: "libc.so.6",
        arch: "i386",
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result).toEqual({
        level: "0",
        addr: "0x1",
        func: "main",
        args: "argc=1, argv=0x...",
        file: "main.c",
        fullName: "/path/to/main.c",
        line: "10",
        from: "libc.so.6",
        arch: "i386",
      });
    });

    it("should handle missing optional fields", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        addr: "0x1",
        func: "main",
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result).toEqual({
        level: "0",
        addr: "0x1",
        func: "main",
        args: "",
        file: "",
        fullName: "",
        line: "",
        from: "",
        arch: "",
      });
    });

    it("should use defaultArgs when args not provided", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        addr: "0x1",
        func: "main",
      };

      const result = parseStackFrameFromGroups(groups, "default_args");

      expect(result.args).toBe("default_args");
    });

    it("should use provided args over defaultArgs", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        addr: "0x1",
        func: "main",
        args: "provided_args",
      };

      const result = parseStackFrameFromGroups(groups, "default_args");

      expect(result.args).toBe("provided_args");
    });

    it("should handle undefined groups", () => {
      const groups: RegExpExecArray["groups"] = undefined as any;

      const result = parseStackFrameFromGroups(groups);

      expect(result).toEqual({
        level: "",
        addr: "",
        func: "",
        args: "",
        file: "",
        fullName: "",
        line: "",
        from: "",
        arch: "",
      });
    });

    it("should handle groups with null values", () => {
      const groups: RegExpExecArray["groups"] = {
        level: null as any,
        addr: null as any,
        func: null as any,
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result.level).toBe("");
      expect(result.addr).toBe("");
      expect(result.func).toBe("");
    });

    it("should handle empty string values in groups", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "",
        addr: "",
        func: "",
        args: "",
        file: "",
        fullname: "",
        line: "",
        from: "",
        arch: "",
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result.level).toBe("");
      expect(result.func).toBe("");
      expect(result.file).toBe("");
    });

    it("should map fullname correctly to fullName", () => {
      const groups: RegExpExecArray["groups"] = {
        fullname: "/full/path/file.c",
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result.fullName).toBe("/full/path/file.c");
      expect((result as any).fullname).toBeUndefined();
    });

    it("should handle complex frame data", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "5",
        addr: "0x40053d2",
        func: "__libc_start_main",
        args: "argv=0x7fffffffe098, envp=0x7fffffffe0b0",
        file: "libc-start.c",
        fullname: "/glibc-2.17/libc/libc-start.c",
        line: "290",
        from: "/lib64/libc.so.6",
        arch: "x86-64",
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result.level).toBe("5");
      expect(result.addr).toBe("0x40053d2");
      expect(result.arch).toBe("x86-64");
      expect(result.from).toBe("/lib64/libc.so.6");
    });

    it("should handle frame with only level and func", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        func: "main",
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result.level).toBe("0");
      expect(result.func).toBe("main");
      expect(result.addr).toBe("");
      expect(result.file).toBe("");
    });

    it("should handle multiple frames with different levels", () => {
      const frames = [
        { level: "0", func: "main", addr: "0x1" },
        { level: "1", func: "caller", addr: "0x2" },
        { level: "2", func: "external", addr: "0x3" },
      ];

      const results = frames.map((frame) =>
        parseStackFrameFromGroups(frame as any),
      );

      expect(results[0]?.level).toBe("0");
      expect(results[1]?.level).toBe("1");
      expect(results[2]?.level).toBe("2");
    });

    // Additional tests for branch coverage on grp function
    it("should return fallback value when group field is undefined", () => {
      const groups: RegExpExecArray["groups"] = {
        level: undefined as any,
      };

      const result = parseStackFrameFromGroups(groups, "");

      expect(result.level).toBe("");
    });

    it("should return provided args even when undefined in groups with no defaultArgs", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        func: "main",
        args: undefined as any,
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result.args).toBe("");
    });

    it("should use defaultArgs when args undefined and defaultArgs provided", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        func: "main",
      };

      const result = parseStackFrameFromGroups(groups, "my_default_args");

      expect(result.args).toBe("my_default_args");
    });

    it("should use provided args over defaultArgs", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        func: "main",
        args: "provided",
      };

      const result = parseStackFrameFromGroups(groups, "default");

      expect(result.args).toBe("provided");
    });

    it("should handle all undefined values with defaults", () => {
      const groups: RegExpExecArray["groups"] = {
        level: undefined as any,
        addr: undefined as any,
        func: undefined as any,
        args: undefined as any,
        file: undefined as any,
        fullname: undefined as any,
        line: undefined as any,
        from: undefined as any,
        arch: undefined as any,
      };

      const result = parseStackFrameFromGroups(groups, "default_args");

      expect(result.level).toBe("");
      expect(result.addr).toBe("");
      expect(result.func).toBe("");
      expect(result.args).toBe("default_args");
      expect(result.file).toBe("");
      expect(result.fullName).toBe("");
      expect(result.line).toBe("");
      expect(result.from).toBe("");
      expect(result.arch).toBe("");
    });

    it("should handle groups with mixed value types", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "5",
        addr: undefined as any,
        func: "func_name",
        args: "args_value",
        file: null as any,
        fullname: "/full/path",
        line: "50",
        from: undefined as any,
        arch: "x86-64",
      };

      const result = parseStackFrameFromGroups(groups);

      expect(result.level).toBe("5");
      expect(result.addr).toBe("");
      expect(result.func).toBe("func_name");
      expect(result.args).toBe("args_value");
      expect(result.file).toBe("");
      expect(result.fullName).toBe("/full/path");
      expect(result.line).toBe("50");
      expect(result.from).toBe("");
      expect(result.arch).toBe("x86-64");
    });
  });
});

// ========== Thread Parsing Helpers Tests ==========
describe("thread-parsing-helpers", () => {
  describe("parseThreadFrameFromGroups", () => {
    it("should parse complete thread frame groups", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        addr: "0x1",
        func: "main",
        args: "argc=1, argv=0x...",
        file: "main.c",
        fullname: "/path/to/main.c",
        line: "10",
        arch: "i386",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result).toEqual({
        level: "0",
        addr: "0x1",
        func: "main",
        args: "argc=1, argv=0x...",
        file: "main.c",
        fullName: "/path/to/main.c",
        line: "10",
        arch: "i386",
      });
    });

    it("should handle missing optional fields", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        func: "main",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result).toEqual({
        level: "0",
        addr: "",
        func: "main",
        args: "",
        file: "",
        fullName: "",
        line: "",
        arch: "",
      });
    });

    it("should handle undefined groups", () => {
      const groups: RegExpExecArray["groups"] = undefined as any;

      const result = parseThreadFrameFromGroups(groups);

      expect(result).toEqual({
        level: "",
        addr: "",
        func: "",
        args: "",
        file: "",
        fullName: "",
        line: "",
        arch: "",
      });
    });

    it("should handle groups with null values", () => {
      const groups: RegExpExecArray["groups"] = {
        level: null as any,
        addr: null as any,
        func: null as any,
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.level).toBe("");
      expect(result.addr).toBe("");
      expect(result.func).toBe("");
    });

    it("should handle empty string values in groups", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "",
        addr: "",
        func: "",
        args: "",
        file: "",
        fullname: "",
        line: "",
        arch: "",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.level).toBe("");
      expect(result.func).toBe("");
    });

    it("should map fullname correctly to fullName", () => {
      const groups: RegExpExecArray["groups"] = {
        fullname: "/full/path/file.c",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.fullName).toBe("/full/path/file.c");
      expect((result as any).fullname).toBeUndefined();
    });

    it("should return all 8 required properties", () => {
      const groups: RegExpExecArray["groups"] = {};

      const result = parseThreadFrameFromGroups(groups);

      expect(Object.keys(result)).toHaveLength(8);
      expect(result).toHaveProperty("level");
      expect(result).toHaveProperty("addr");
      expect(result).toHaveProperty("func");
      expect(result).toHaveProperty("args");
      expect(result).toHaveProperty("file");
      expect(result).toHaveProperty("fullName");
      expect(result).toHaveProperty("line");
      expect(result).toHaveProperty("arch");
    });

    it("should handle complex thread frame data", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "2",
        addr: "0x40053d2",
        func: "pthread_start",
        args: "arg=0x7fff..., start_routine=0x...",
        file: "thread.c",
        fullname: "/libc/thread.c",
        line: "150",
        arch: "x86-64",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.level).toBe("2");
      expect(result.addr).toBe("0x40053d2");
      expect(result.arch).toBe("x86-64");
      expect(result.args).toBe("arg=0x7fff..., start_routine=0x...");
    });

    it("should handle multiple thread frames", () => {
      const frames = [
        { level: "0", func: "work_fn", addr: "0x1" },
        { level: "1", func: "thread_start", addr: "0x2" },
        { level: "2", func: "pthread_create", addr: "0x3" },
      ];

      const results = frames.map((frame) =>
        parseThreadFrameFromGroups(frame as any),
      );

      expect(results).toHaveLength(3);
      expect(results[0]?.func).toBe("work_fn");
      expect(results[1]?.func).toBe("thread_start");
      expect(results[2]?.func).toBe("pthread_create");
    });

    it("should handle thread frame without file/fullname/line", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        addr: "0x1",
        func: "main",
        args: "",
        arch: "arm",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.level).toBe("0");
      expect(result.func).toBe("main");
      expect(result.file).toBe("");
      expect(result.fullName).toBe("");
      expect(result.line).toBe("");
      expect(result.arch).toBe("arm");
    });

    it("should handle special characters in func/file names", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        func: "_ZN5std4path4Path3new17h1234567890abcdefE",
        file: "path/to/lib.rs",
        fullname: "/home/user/project/src/lib.rs",
        line: "42",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.func).toBe("_ZN5std4path4Path3new17h1234567890abcdefE");
      expect(result.file).toBe("path/to/lib.rs");
    });

    it("should not use defaultArgs parameter (unlike stack helper)", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "0",
        func: "main",
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.args).toBe("");
    });

    // Additional tests for branch coverage on grp function
    it("should return empty string for all undefined groups", () => {
      const groups: RegExpExecArray["groups"] = {
        level: undefined as any,
        addr: undefined as any,
        func: undefined as any,
        args: undefined as any,
        file: undefined as any,
        fullname: undefined as any,
        line: undefined as any,
        arch: undefined as any,
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.level).toBe("");
      expect(result.addr).toBe("");
      expect(result.func).toBe("");
      expect(result.args).toBe("");
      expect(result.file).toBe("");
      expect(result.fullName).toBe("");
      expect(result.line).toBe("");
      expect(result.arch).toBe("");
    });

    it("should handle groups with mixed empty and undefined values", () => {
      const groups: RegExpExecArray["groups"] = {
        level: "5",
        addr: undefined as any,
        func: "",
        args: "some_args",
        file: null as any,
        fullname: undefined as any,
        line: "100",
        arch: null as any,
      };

      const result = parseThreadFrameFromGroups(groups);

      expect(result.level).toBe("5");
      expect(result.addr).toBe("");
      expect(result.func).toBe("");
      expect(result.args).toBe("some_args");
      expect(result.file).toBe("");
      expect(result.fullName).toBe("");
      expect(result.line).toBe("100");
      expect(result.arch).toBe("");
    });
  });
});
