Feature: Block Transaction IDs
  As a Liquid network observer
  I want to list all transaction IDs in a block
  So that I can verify the count and format

  Scenario: List transaction IDs for the fixture block
    Given the Liquid API is available
    When I request the transaction IDs for block "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
    Then the response should contain exactly 3 transaction IDs
    And each transaction ID should be 64 hexadecimal characters
    And all transaction IDs should be unique
    And the list should include "5ce71ca4d9d674cd27e33fda434914fc84f8390ae79c578989b3e6b95f7c94b7"
