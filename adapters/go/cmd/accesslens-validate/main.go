// accesslens-validate checks an exported AccessLens v1 JSON project using only the Go standard library.
package main

import (
	"encoding/json"
	"fmt"
	"os"
)

type Record struct {
	ID string `json:"id"`
}
type Project struct {
	SchemaVersion int `json:"schemaVersion"`
	Organisations []Record `json:"organisations"`
	Buildings []Record `json:"buildings"`
	Floors []Record `json:"floors"`
	Observations []Record `json:"observations"`
	Tasks []Record `json:"tasks"`
}

func Validate(data []byte) error {
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil { return fmt.Errorf("invalid JSON: %w", err) }
	for _, key := range []string{"organisations", "buildings", "floors", "observations", "tasks"} {
		if _, ok := raw[key]; !ok { return fmt.Errorf("missing required field %q", key) }
	}
	var project Project
	if err := json.Unmarshal(data, &project); err != nil { return fmt.Errorf("invalid project shape: %w", err) }
	if project.SchemaVersion != 1 { return fmt.Errorf("unsupported schemaVersion %d (expected 1)", project.SchemaVersion) }
	all := [][]Record{project.Organisations, project.Buildings, project.Floors, project.Observations, project.Tasks}
	seen := make(map[string]struct{})
	for _, group := range all {
		for _, record := range group {
			if record.ID == "" { return fmt.Errorf("a record is missing its id") }
			if _, exists := seen[record.ID]; exists { return fmt.Errorf("duplicate record id %q", record.ID) }
			seen[record.ID] = struct{}{}
		}
	}
	return nil
}

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: accesslens-validate <project.json>")
		os.Exit(2)
	}
	data, err := os.ReadFile(os.Args[1])
	if err != nil { fmt.Fprintln(os.Stderr, err); os.Exit(2) }
	if err := Validate(data); err != nil { fmt.Fprintln(os.Stderr, "INVALID:", err); os.Exit(1) }
	fmt.Println("VALID: AccessLens v1 JSON structure and record IDs passed checks.")
}
