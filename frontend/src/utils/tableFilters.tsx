import { Button, Input, InputNumber, Row } from "antd";
import type { ColumnType } from "antd/es/table";
import { FilterFilled, SearchOutlined } from "@ant-design/icons";

export function getTextColumnFilter<T>(
  placeholder: string,
  extractText: (record: T) => string
): Pick<ColumnType<T>, "filterDropdown" | "filterIcon" | "onFilter"> {
  return {
    filterIcon: (filtered: boolean) => (
      <FilterFilled style={{ color: filtered ? "#1677ff" : undefined }} />
    ),
    filterDropdown: ({ setSelectedKeys, selectedKeys, confirm, clearFilters, close }) => (
      <div style={{ padding: 12, width: 230 }} onKeyDown={(e) => e.stopPropagation()}>
        <Input
          placeholder={placeholder}
          prefix={<SearchOutlined />}
          value={selectedKeys[0]}
          onChange={(e) => setSelectedKeys(e.target.value ? [e.target.value] : [])}
          onPressEnter={() => confirm()}
          style={{ marginBottom: 8 }}
          allowClear
        />
        <Row justify="space-between">
          <Button
            size="small"
            onClick={() => {
              clearFilters?.();
              confirm();
            }}
          >
            Reset
          </Button>
          <Button
            type="primary"
            size="small"
            onClick={() => {
              confirm();
              close();
            }}
          >
            OK
          </Button>
        </Row>
      </div>
    ),
    onFilter: (value, record) =>
      extractText(record).toLowerCase().includes(String(value).toLowerCase()),
  };
}

export function getNumberColumnFilter<T>(
  placeholder: string,
  extractNumber: (record: T) => number
): Pick<ColumnType<T>, "filterDropdown" | "filterIcon" | "onFilter"> {
  return {
    filterIcon: (filtered: boolean) => (
      <FilterFilled style={{ color: filtered ? "#1677ff" : undefined }} />
    ),
    filterDropdown: ({ setSelectedKeys, selectedKeys, confirm, clearFilters, close }) => (
      <div style={{ padding: 12, width: 200 }} onKeyDown={(e) => e.stopPropagation()}>
        <InputNumber
          placeholder={placeholder}
          min={1}
          style={{ width: "100%", marginBottom: 8 }}
          value={selectedKeys[0] !== undefined ? Number(selectedKeys[0]) : undefined}
          onChange={(val) => setSelectedKeys(val !== null && val !== undefined ? [String(val)] : [])}
          onPressEnter={() => confirm()}
        />
        <Row justify="space-between">
          <Button
            size="small"
            onClick={() => {
              clearFilters?.();
              confirm();
            }}
          >
            Reset
          </Button>
          <Button
            type="primary"
            size="small"
            onClick={() => {
              confirm();
              close();
            }}
          >
            OK
          </Button>
        </Row>
      </div>
    ),
    onFilter: (value, record) => extractNumber(record) === Number(value),
  };
}
