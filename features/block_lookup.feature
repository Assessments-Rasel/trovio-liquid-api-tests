Feature: Block Lookup by Height
  As a Liquid network observer
  I want to look up a block by its height
  So that I can retrieve the matching block hash

  Scenario: Retrieve block hash for the fixture height
    Given the Liquid API is available
    When I request the block hash for height 3000009
    Then the response should succeed
    And the hash should equal "641d48c6cb93500d1773a8ceb9bdf6766aa921a43b30e77cacd01bf3cde97e78"
    And the hash should be 64 hexadecimal characters
