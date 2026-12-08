Feature: Liquid Confidential Outputs
  As a Liquid network observer
  I want to inspect transaction outputs
  So that I can distinguish visible amounts from confidential commitments

  Scenario: Verify mixed outputs in the fixture confidential transaction
    Given the Liquid API is available
    When I request transaction "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
    Then at least one output should have a visible value and asset ID
    And at least one output should have a value commitment and asset commitment
    And no commitment output should expose a plain value field
